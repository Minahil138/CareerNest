import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";

const router = Router();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COMPANY_VERIFICATION_ACTIONS = ["verified", "rejected", "suspended", "active"];
const JOB_MODERATION_STATUSES = ["approved", "rejected", "closed"];

function requireAdmin(request, response) {
  if (request.auth.profile.role !== "admin") {
    response.status(403).json({ error: "Administrator access is required." });
    return false;
  }
  return true;
}

function validateOptionalFilter(value, allowed, fieldName) {
  if (value === undefined || value === "") return null;
  if (!allowed.includes(value)) {
    return `${fieldName} must be one of: ${allowed.join(", ")}.`;
  }
  return null;
}

function getPage(request, response) {
  const page = request.query.page === undefined ? 1 : Number(request.query.page);
  const pageSize = request.query.pageSize === undefined ? 8 : Number(request.query.pageSize);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000
      || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    response.status(400).json({ error: "page must be positive and pageSize must be between 1 and 100." });
    return null;
  }
  return { page, pageSize, start: (page - 1) * pageSize, end: page * pageSize - 1 };
}

function normalizeSearch(value) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 100).replace(/[%,()\\"]/g, " ");
}

function applySearch(query, search, columns) {
  if (!search) return query;
  return query.or(columns.map((column) => `${column}.ilike.%${search}%`).join(","));
}

router.get("/overview", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;
  try {
    const { data, error } = await request.auth.supabase.rpc("admin_get_dashboard_summary");
    if (error) {
      next(error);
      return;
    }
    response.json(data);
  } catch (error) {
    next(error);
  }
});

router.get("/users", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;
  const page = getPage(request, response);
  if (!page) return;

  const roleError = validateOptionalFilter(
    request.query.role,
    ["student", "employer", "admin"],
    "role"
  );
  if (roleError) {
    response.status(400).json({ error: roleError });
    return;
  }
  const statusError = validateOptionalFilter(
    request.query.status,
    ["active", "suspended"],
    "status"
  );
  if (statusError) {
    response.status(400).json({ error: statusError });
    return;
  }

  try {
    const { supabase } = request.auth;
    let query = supabase
      .from("profiles")
      .select("id,email,display_name,role,account_status,phone,education,skills,interests,created_at,updated_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page.start, page.end);

    if (request.query.role) query = query.eq("role", request.query.role);
    if (request.query.status) query = query.eq("account_status", request.query.status);
    query = applySearch(query, normalizeSearch(request.query.search), ["display_name", "email"]);
    if (request.query.period === "7" || request.query.period === "30") {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - Number(request.query.period));
      query = query.gte("created_at", cutoff.toISOString());
    }

    const { data, error, count } = await query;
    if (error) {
      next(error);
      return;
    }

    const profiles = data || [];
    const profileIds = profiles.map((profile) => profile.id);
    const applicationCounts = new Map();
    if (profileIds.length) {
      const counts = await Promise.all(profileIds.map(async (profileId) => {
        const { count: applicationCount, error: applicationError } = await supabase
          .from("applications")
          .select("id", { count: "exact", head: true })
          .eq("job_hunter_id", profileId);
        return { profileId, applicationCount, error: applicationError };
      }));
      const failedCount = counts.find((item) => item.error);
      if (failedCount) {
        next(failedCount.error);
        return;
      }
      for (const item of counts) {
        applicationCounts.set(item.profileId, item.applicationCount || 0);
      }
    }

    response.json({
      items: profiles.map((profile) => ({
        id: profile.id,
        email: profile.email,
        displayName: profile.display_name,
        role: profile.role,
        accountStatus: profile.account_status,
        phone: profile.phone,
        education: profile.education,
        skills: profile.skills,
        interests: profile.interests,
        createdAt: profile.created_at,
        updatedAt: profile.updated_at,
        applicationCount: applicationCounts.get(profile.id) || 0,
      })),
      total: count || 0,
      page: page.page,
      pageSize: page.pageSize,
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/users/:userId/status", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;
  const { userId } = request.params;
  if (!UUID_PATTERN.test(userId)) {
    response.status(400).json({ error: "userId must be a valid UUID." });
    return;
  }
  const { status } = request.body || {};
  if (!["active", "suspended"].includes(status)) {
    response.status(400).json({ error: "status must be active or suspended." });
    return;
  }

  try {
    const { data, error } = await request.auth.supabase.rpc("admin_update_student_status", {
      p_user_id: userId,
      p_status: status,
    });
    if (error) {
      if (error.code === "P0002") {
        response.status(404).json({ error: "Job hunter account was not found." });
        return;
      }
      if (error.code === "42501") {
        response.status(403).json({ error: "Administrator access is required." });
        return;
      }
      if (error.code === "22023") {
        response.status(400).json({ error: error.message });
        return;
      }
      next(error);
      return;
    }
    response.json(data);
  } catch (error) {
    next(error);
  }
});

router.get("/companies", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;
  const page = getPage(request, response);
  if (!page) return;

  try {
    const { supabase } = request.auth;
    let query = supabase
      .from("companies")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page.start, page.end);
    query = applySearch(query, normalizeSearch(request.query.search), ["name", "industry", "location"]);
    if (request.query.status) query = query.eq("account_status", request.query.status);
    if (request.query.verification) query = query.eq("verification_status", request.query.verification);
    const { data, error, count } = await query;

    if (error) {
      next(error);
      return;
    }

    const companies = data || [];
    const ownerIds = companies.map((company) => company.owner_id).filter(Boolean);
    const jobsByOwner = new Map();
    if (ownerIds.length) {
      const counts = await Promise.all(ownerIds.map(async (ownerId) => {
        const { count: jobCount, error: jobsError } = await supabase
          .from("jobs")
          .select("id", { count: "exact", head: true })
          .eq("employer_id", ownerId);
        return { ownerId, jobCount, error: jobsError };
      }));
      const failedCount = counts.find((item) => item.error);
      if (failedCount) {
        next(failedCount.error);
        return;
      }
      for (const item of counts) {
        jobsByOwner.set(item.ownerId, item.jobCount || 0);
      }
    }

    response.json({
      items: companies.map((company) => ({ ...company, job_count: jobsByOwner.get(company.owner_id) || 0 })),
      total: count || 0,
      page: page.page,
      pageSize: page.pageSize,
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/companies/:companyId/verification", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;

  const { companyId } = request.params;
  if (!UUID_PATTERN.test(companyId)) {
    response.status(400).json({ error: "companyId must be a valid UUID." });
    return;
  }

  const { action, rejectionReason = null } = request.body || {};
  if (!COMPANY_VERIFICATION_ACTIONS.includes(action)) {
    response.status(400).json({
      error: `action must be one of: ${COMPANY_VERIFICATION_ACTIONS.join(", ")}.`,
    });
    return;
  }
  if (rejectionReason !== null && typeof rejectionReason !== "string") {
    response.status(400).json({ error: "rejectionReason must be a string or null." });
    return;
  }
  if (typeof rejectionReason === "string" && rejectionReason.length > 1000) {
    response.status(400).json({ error: "rejectionReason must be 1000 characters or fewer." });
    return;
  }
  if (action === "rejected" && !rejectionReason?.trim()) {
    response.status(400).json({ error: "A rejection reason is required." });
    return;
  }

  try {
    const { data, error } = await request.auth.supabase.rpc(
      "admin_update_company_verification",
      {
        p_company_id: companyId,
        p_action: action,
        p_rejection_reason: rejectionReason?.trim() || null,
      }
    );

    if (error) {
      if (error.code === "P0002") {
        response.status(404).json({ error: "Company was not found." });
        return;
      }
      if (error.code === "42501") {
        response.status(403).json({ error: "Administrator access is required." });
        return;
      }
      if (error.code === "22023") {
        response.status(400).json({ error: error.message });
        return;
      }
      next(error);
      return;
    }

    response.json(data);
  } catch (error) {
    next(error);
  }
});

router.get("/jobs", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;
  const page = getPage(request, response);
  if (!page) return;

  try {
    const { supabase } = request.auth;
    let query = supabase
      .from("jobs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page.start, page.end);
    query = applySearch(query, normalizeSearch(request.query.search), ["title", "company", "location"]);
    if (request.query.status) query = query.eq("status", request.query.status);
    if (request.query.category === "Other") {
      query = query.or("category.is.null,category.eq.Other,category.eq.");
    } else if (request.query.category) {
      query = query.eq("category", request.query.category);
    }
    if (request.query.type) query = query.eq("type", request.query.type);
    if (request.query.employerId) query = query.eq("employer_id", request.query.employerId);

    const { data, error, count } = await query;
    if (error) {
      next(error);
      return;
    }
    response.json({ items: data || [], total: count || 0, page: page.page, pageSize: page.pageSize });
  } catch (error) {
    next(error);
  }
});

router.patch("/jobs/:jobId/status", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;

  const { jobId } = request.params;
  if (!UUID_PATTERN.test(jobId)) {
    response.status(400).json({ error: "jobId must be a valid UUID." });
    return;
  }

  const { status, reason = null } = request.body || {};
  if (!JOB_MODERATION_STATUSES.includes(status)) {
    response.status(400).json({
      error: `status must be one of: ${JOB_MODERATION_STATUSES.join(", ")}.`,
    });
    return;
  }
  if (reason !== null && typeof reason !== "string") {
    response.status(400).json({ error: "reason must be a string or null." });
    return;
  }
  if (typeof reason === "string" && reason.length > 1000) {
    response.status(400).json({ error: "reason must be 1000 characters or fewer." });
    return;
  }
  if (status === "rejected" && !reason?.trim()) {
    response.status(400).json({ error: "A rejection reason is required." });
    return;
  }

  try {
    const { data, error } = await request.auth.supabase.rpc(
      "admin_update_job_status",
      {
        p_job_id: jobId,
        p_status: status,
        p_rejection_reason: reason?.trim() || null,
      }
    );

    if (error) {
      if (error.code === "P0002") {
        response.status(404).json({ error: "Job listing was not found." });
        return;
      }
      if (error.code === "42501") {
        response.status(403).json({ error: "Administrator access is required." });
        return;
      }
      if (error.code === "22023") {
        response.status(400).json({ error: error.message });
        return;
      }
      next(error);
      return;
    }

    response.json(data);
  } catch (error) {
    next(error);
  }
});

router.delete("/jobs/:jobId", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;

  const { jobId } = request.params;
  if (!UUID_PATTERN.test(jobId)) {
    response.status(400).json({ error: "jobId must be a valid UUID." });
    return;
  }

  try {
    const { data, error } = await request.auth.supabase.rpc("admin_delete_job", {
      p_job_id: jobId,
    });

    if (error) {
      if (error.code === "P0002") {
        response.status(404).json({ error: "Job listing was not found." });
        return;
      }
      if (error.code === "42501") {
        response.status(403).json({ error: "Administrator access is required." });
        return;
      }
      if (error.code === "23503") {
        response.status(409).json({
          error: "This job has linked applications, saved jobs, or reports and cannot be deleted.",
        });
        return;
      }
      next(error);
      return;
    }

    response.json(data);
  } catch (error) {
    next(error);
  }
});

router.get("/reports", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;
  const page = getPage(request, response);
  if (!page) return;

  try {
    const { supabase } = request.auth;
    let query = supabase
      .from("reports")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page.start, page.end);
    query = applySearch(query, normalizeSearch(request.query.search), ["reason", "details"]);
    if (request.query.status) query = query.eq("status", request.query.status);
    if (["7", "30", "90"].includes(request.query.period)) {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - Number(request.query.period));
      query = query.gte("created_at", cutoff.toISOString());
    }

    const { data, error, count } = await query;
    if (error) {
      next(error);
      return;
    }
    response.json({ items: data || [], total: count || 0, page: page.page, pageSize: page.pageSize });
  } catch (error) {
    next(error);
  }
});

router.get("/applications", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;
  const page = getPage(request, response);
  if (!page) return;

  const statusError = validateOptionalFilter(
    request.query.status,
    ["submitted", "under_review", "shortlisted", "interview", "accepted", "rejected"],
    "status"
  );
  if (statusError) {
    response.status(400).json({ error: statusError });
    return;
  }

  try {
    const { supabase } = request.auth;
    let query = supabase
      .from("applications")
      .select("id,job_id,job_hunter_id,employer_id,job_title,company,student_name,student_email,status,created_at,updated_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page.start, page.end);
    query = applySearch(query, normalizeSearch(request.query.search), ["student_name", "student_email", "job_title", "company"]);
    if (request.query.status) query = query.eq("status", request.query.status);
    if (request.query.studentId) query = query.eq("job_hunter_id", request.query.studentId);
    if (request.query.jobId) query = query.eq("job_id", request.query.jobId);

    const { data, error, count } = await query;
    if (error) {
      next(error);
      return;
    }
    response.json({
      items: (data || []).map((application) => ({
        ...application,
        studentId: application.job_hunter_id,
        studentName: application.student_name,
        studentEmail: application.student_email,
        jobId: application.job_id,
        jobTitle: application.job_title,
        createdAt: application.created_at,
        status: application.status.replace(/_/g, "-"),
      })),
      total: count || 0,
      page: page.page,
      pageSize: page.pageSize,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/activity", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;
  const page = getPage(request, response);
  if (!page) return;

  try {
    const { data, error } = await request.auth.supabase.rpc("admin_page_activity", {
      p_page: page.page,
      p_page_size: page.pageSize,
      p_search: normalizeSearch(request.query.search) || null,
    });
    if (error) {
      next(error);
      return;
    }
    response.json(data);
  } catch (error) {
    next(error);
  }
});

router.patch("/reports/:reportId/resolve", authenticate, async (request, response, next) => {
  if (!requireAdmin(request, response)) return;
  const { reportId } = request.params;
  if (!UUID_PATTERN.test(reportId)) {
    response.status(400).json({ error: "reportId must be a valid UUID." });
    return;
  }

  try {
    const { data, error } = await request.auth.supabase.rpc("admin_resolve_report", {
      p_report_id: reportId,
    });
    if (error) {
      if (error.code === "P0002") {
        response.status(404).json({ error: "Report was not found." });
        return;
      }
      if (error.code === "42501") {
        response.status(403).json({ error: "Administrator access is required." });
        return;
      }
      if (error.code === "22023") {
        response.status(409).json({ error: error.message });
        return;
      }
      next(error);
      return;
    }
    response.json(data);
  } catch (error) {
    next(error);
  }
});

export default router;
