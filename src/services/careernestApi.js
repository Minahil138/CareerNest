import { apiRequest } from "./apiClient";

function queryString(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

function studentJobPayload(jobOrId) {
  if (!jobOrId || typeof jobOrId !== "object") {
    return { jobId: jobOrId };
  }

  const { id, kind } = jobOrId;
  return {
    jobId: id,
    ...(kind === "external" ? {
      externalJob: {
        id,
        kind,
        source: jobOrId.source,
        sourceId: jobOrId.sourceId,
        title: jobOrId.title,
        company: jobOrId.company,
        companyLogoUrl: jobOrId.companyLogoUrl,
        location: jobOrId.location,
        type: jobOrId.type,
        category: jobOrId.category,
        descriptionText: (jobOrId.descriptionText || jobOrId.description || "").slice(0, 12000),
        sourceUrl: jobOrId.sourceUrl,
        applicationUrl: jobOrId.applicationUrl,
        workMode: jobOrId.workMode,
        salary: jobOrId.salary,
        salaryCurrency: jobOrId.salaryCurrency,
        deadline: jobOrId.deadline,
        publishedAt: jobOrId.publishedAt,
        skills: jobOrId.skills,
        tags: jobOrId.tags,
        benefits: jobOrId.benefits,
        requirements: jobOrId.requirements,
        qualifications: jobOrId.qualifications,
        responsibilities: jobOrId.responsibilities,
      },
    } : {}),
  };
}

export const profileApi = {
  get: () => apiRequest("/profiles/me"),
  update: (changes) => apiRequest("/profiles/me", {
    method: "PATCH",
    body: JSON.stringify(changes),
  }),
};

export const accountApi = {
  deleteCurrent: () => apiRequest("/auth/me", { method: "DELETE" }),
};

export const studentApi = {
  getSavedJobs: (filters = {}, options = {}) => {
    const query = queryString(filters);
    return apiRequest(`/student/saved-jobs${query ? `?${query}` : ""}`, options);
  },
  saveJob: (jobOrId) => apiRequest("/student/saved-jobs", {
    method: "POST",
    body: JSON.stringify(studentJobPayload(jobOrId)),
  }),
  removeSavedJob: (jobId) => apiRequest(`/student/saved-jobs/${encodeURIComponent(jobId)}`, {
    method: "DELETE",
  }),
  getApplications: (filters = {}, options = {}) => {
    const query = queryString(filters);
    return apiRequest(`/student/applications${query ? `?${query}` : ""}`, options);
  },
  createApplication: (jobOrId, coverLetter, resumePath = null) => apiRequest("/student/applications", {
    method: "POST",
    body: JSON.stringify({
      ...studentJobPayload(jobOrId),
      ...(coverLetter ? { coverLetter } : {}),
      ...(resumePath ? { resumePath } : {}),
    }),
  }),
};

export const employerApi = {
  getCompany: (options = {}) => apiRequest("/employer/company", options),
  updateCompany: (changes) => apiRequest("/employer/company", {
    method: "PATCH",
    body: JSON.stringify(changes),
  }),
  getJobs: (filters = {}, options = {}) => {
    const query = queryString(filters);
    return apiRequest(`/employer/jobs${query ? `?${query}` : ""}`, options);
  },
  createJob: (job) => apiRequest("/employer/jobs", {
    method: "POST",
    body: JSON.stringify(job),
  }),
  updateJob: (jobId, changes) => apiRequest(`/employer/jobs/${encodeURIComponent(jobId)}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  }),
  getApplicants: (jobId) => apiRequest(`/employer/jobs/${encodeURIComponent(jobId)}`),
  getApplicantsPage: (filters = {}, options = {}) => {
    const query = queryString(filters);
    return apiRequest(`/employer/applicants${query ? `?${query}` : ""}`, options);
  },
};

export const adminApi = {
  getOverview: () => apiRequest("/admin/overview"),
  getUsers: (filters = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
    }
    const query = params.toString();
    return apiRequest(`/admin/users${query ? `?${query}` : ""}`);
  },
  updateUserStatus: (userId, status) => apiRequest(`/admin/users/${encodeURIComponent(userId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  }),
  getCompanies: (filters = {}) => {
    const query = queryString(filters);
    return apiRequest(`/admin/companies${query ? `?${query}` : ""}`);
  },
  updateCompanyVerification: (companyId, action, rejectionReason = null) => apiRequest(
    `/admin/companies/${encodeURIComponent(companyId)}/verification`,
    {
      method: "PATCH",
      body: JSON.stringify({ action, rejectionReason }),
    }
  ),
  getJobs: (filters = {}) => {
    const query = queryString(filters);
    return apiRequest(`/admin/jobs${query ? `?${query}` : ""}`);
  },
  updateJobStatus: (jobId, status, reason = null) => apiRequest(
    `/admin/jobs/${encodeURIComponent(jobId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, reason }),
    }
  ),
  deleteJob: (jobId) => apiRequest(`/admin/jobs/${encodeURIComponent(jobId)}`, {
    method: "DELETE",
  }),
  getApplications: (filters = {}) => {
    const query = queryString(filters);
    return apiRequest(`/admin/applications${query ? `?${query}` : ""}`);
  },
  getActivity: (filters = {}) => {
    const query = queryString(filters);
    return apiRequest(`/admin/activity${query ? `?${query}` : ""}`);
  },
  getReports: (filters = {}) => {
    const query = queryString(filters);
    return apiRequest(`/admin/reports${query ? `?${query}` : ""}`);
  },
  resolveReport: (reportId) => apiRequest(`/admin/reports/${encodeURIComponent(reportId)}/resolve`, {
    method: "PATCH",
  }),
};
