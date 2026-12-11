import { getStoredFile, putStoredFile } from "../../../services/fileStorage";

const CACHE_DURATION = 60 * 60 * 1000;
const inFlightPageRequests = new Map();
const loadedJobs = new Map();
let loadedFeedStates = null;

const FEEDS = [
  {
    key: "arbeitnow-de",
    name: "Arbeitnow",
    url: "https://www.arbeitnow.com/api/job-board-api?page=1",
    map: (payload) => (Array.isArray(payload.data) ? payload.data : []).map((job) => mapArbeitnow(job)),
  },
  {
    key: "arbeitnow-uk",
    name: "Arbeitnow UK",
    url: "https://www.arbeitnow.co.uk/api/job-board-api?page=1",
    map: (payload) => (Array.isArray(payload.data) ? payload.data : []).map((job) => mapArbeitnow(job, "United Kingdom")),
  },
  {
    key: "jobicy",
    name: "Jobicy",
    url: "https://jobicy.com/api/jobs?count=10",
    map: (payload) => (Array.isArray(payload.jobs) ? payload.jobs : []).map(mapJobicy),
  },
];

function extractText(html = "") {
  let source = String(html);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parsed = new DOMParser().parseFromString(source, "text/html");
    const text = parsed.body.innerText || parsed.body.textContent || "";
    if (/<\s*(?:div|p|ul|ol|li|h[1-6]|section|article)\b/i.test(text)) {
      source = text;
      continue;
    }
    return text.replace(/\s+/g, " ").trim();
  }
  return source.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function getCategory(values) {
  const text = values.filter(Boolean).join(" ").toLowerCase();
  if (/cyber.?security|infosec/.test(text)) return "Cybersecurity";
  if (/machine learning|\bai\b|artificial intelligence|deep learning/.test(text)) return "Artificial Intelligence";
  if (/data science|data scientist|data analyst/.test(text)) return "Data Science";
  if (/web developer|web development|frontend|front-end|back.?end/.test(text)) return "Web Development";
  if (/mobile|ios|android/.test(text)) return "Mobile Development";
  if (/ui.?ux|user experience|user interface|product design/.test(text)) return "UI/UX Design";
  if (/graphic design|visual design/.test(text)) return "Graphic Design";
  if (/digital marketing|seo|social media|marketing/.test(text)) return "Digital Marketing";
  if (/finance|accounting/.test(text)) return "Finance";
  if (/human resources|\bhr\b|recruit/.test(text)) return "Human Resources";
  if (/content writer|content writing|copywriter/.test(text)) return "Content Writing";
  if (/engineer|engineering/.test(text)) return "Engineering";
  if (/business|sales|operations|product manager/.test(text)) return "Business";
  if (/software development|software engineer|developer|programming|technology/.test(text)) return "Software Development";
  return "Other";
}

function getEmploymentTypes(values) {
  const types = values.filter(Boolean).map((value) => String(value).toLowerCase());
  const result = [];
  const addIf = (test, label) => {
    if (types.some((value) => test.test(value)) && !result.includes(label)) result.push(label);
  };
  addIf(/intern|praktik/, "Internship");
  addIf(/full.?time|permanent|unbefristet|festanstellung/, "Full-time");
  addIf(/part.?time|werkstudent/, "Part-time");
  addIf(/contract|contractor|freelance/, "Contract");
  addIf(/freelance/, "Freelance");
  addIf(/temporary|temp\b|befristet/, "Temporary");
  addIf(/graduate|entry.?level|berufseinstieg|early.?career/, "Graduate / Entry-Level");
  return result.length ? result : [];
}

function salaryCurrency(salary = "") {
  const text = String(salary);
  const code = text.match(/\b(PKR|USD|GBP|EUR|CAD|AUD)\b/i);
  if (code) return code[1].toUpperCase();
  if (text.includes("£")) return "GBP";
  if (text.includes("€")) return "EUR";
  return "";
}

function mapArbeitnow(job, feedCountry = "") {
  const tags = Array.isArray(job.tags) ? job.tags : [];
  const jobTypes = Array.isArray(job.job_types) ? job.job_types : [];
  const location = job.location || "";
  const url = job.url || "";
  const timestamp = Number(job.created_at);
  const title = job.title || "";
  const company = job.company_name || "";
  const id = `external:arbeitnow:${job.slug}`;
  return {
    id,
    sourceId: job.slug,
    source: "Arbeitnow",
    sourceUrl: url,
    applicationUrl: url,
    title,
    company,
    companyInitial: company.charAt(0).toUpperCase(),
    companyLogoUrl: "",
    companyWebsite: "",
    companyDescription: "",
    description: job.description || "",
    descriptionText: extractText(job.description || ""),
    responsibilities: [],
    requirements: [],
    qualifications: [],
    skills: [],
    tags,
    benefits: Array.isArray(job.benefits) ? job.benefits : [],
    location,
    countryText: [location, feedCountry].filter(Boolean).join(" "),
    category: getCategory([title, ...tags]),
    type: getEmploymentTypes(jobTypes).join(" · ") || jobTypes.join(", ") || "",
    employmentTypes: getEmploymentTypes(jobTypes),
    workMode: job.remote === true ? "Remote" : "Not specified",
    remote: job.remote === true,
    salary: "",
    salaryCurrency: "",
    deadline: "",
    publishedAt: Number.isFinite(timestamp) ? new Date(timestamp * 1000).toISOString() : "",
    status: "external",
    kind: "external",
    createdAt: Number.isFinite(timestamp) ? new Date(timestamp * 1000).toISOString() : "",
    sourceJobTypes: jobTypes,
  };
}

function mapJobicy(job) {
  const industries = Array.isArray(job.jobIndustry) ? job.jobIndustry : [];
  const jobTypes = Array.isArray(job.jobType) ? job.jobType : [];
  const title = job.jobTitle || "";
  const company = job.companyName || "";
  const location = job.jobGeo || "";
  const url = job.url || "";
  const salary = job.salaryMin || job.salaryMax
    ? `${job.salaryMin || ""}${job.salaryMin && job.salaryMax ? " - " : ""}${job.salaryMax || ""}${job.salaryCurrency ? ` ${job.salaryCurrency}` : ""}${job.salaryPeriod ? ` / ${job.salaryPeriod}` : ""}`
    : job.salary || "";
  const description = job.jobDescription || job.jobExcerpt || "";
  const id = `external:jobicy:${job.id}`;
  const rawTypes = jobTypes.map((value) => String(value));
  const salaryCode = job.salaryCurrency || salaryCurrency(salary);
  const level = job.jobLevel || "";
  const employmentTypes = getEmploymentTypes([...rawTypes, level]);
  return {
    id,
    sourceId: String(job.id),
    source: "Jobicy",
    sourceUrl: url,
    applicationUrl: url,
    title,
    company,
    companyInitial: company.charAt(0).toUpperCase(),
    companyLogoUrl: job.companyLogo || "",
    companyWebsite: "",
    companyDescription: "",
    description,
    descriptionText: extractText(description),
    responsibilities: [],
    requirements: [],
    qualifications: [],
    skills: Array.isArray(job.jobSkills) ? job.jobSkills : [],
    tags: industries,
    benefits: Array.isArray(job.jobBenefits) ? job.jobBenefits : [],
    location,
    countryText: location,
    category: getCategory([title, ...industries]),
    type: employmentTypes.join(" · ") || rawTypes.join(", ") || "",
    employmentTypes,
    workMode: "Remote",
    remote: true,
    salary: salary || "",
    salaryCurrency: salaryCode,
    deadline: job.expiryDate || "",
    publishedAt: job.pubDate || job.datePosted || "",
    status: "external",
    kind: "external",
    createdAt: job.pubDate || job.datePosted || "",
    sourceJobTypes: rawTypes,
    jobLevel: level,
    jobLevelSlugs: Array.isArray(job.jobLevelSlugs) ? job.jobLevelSlugs : [],
  };
}

function getPaginationState(feed, payload, pageNumber) {
  if (feed.key === "jobicy") {
    const nextCursor = payload.nextCursor || "";
    return {
      pageNumber,
      pageSize: Number(payload.jobCount) || 0,
      nextCursor,
      hasMore: Boolean(payload.hasMore && nextCursor),
      total: Number.isFinite(payload.totalCount) ? payload.totalCount : null,
    };
  }
  const links = payload.links || {};
  const meta = payload.meta || {};
  const lastPage = links.last ? Number(new URL(links.last, feed.url).searchParams.get("page")) : null;
  return {
    pageNumber: Number(meta.current_page) || pageNumber,
    pageSize: Number(meta.per_page) || 0,
    nextUrl: links.next ? new URL(links.next, feed.url).toString() : "",
    hasMore: Boolean(links.next),
    totalPages: Number.isFinite(lastPage) && lastPage > 0 ? lastPage : null,
  };
}

function getFeedPageRequest(feed, previousState) {
  if (!previousState || previousState.retryInitial) {
    return { url: feed.url, pageNumber: 1, cacheKey: `external-job-feed-v4:${feed.key}:first` };
  }
  const pageNumber = previousState.pageNumber + 1;
  if (feed.key === "jobicy") {
    const url = new URL(feed.url);
    url.searchParams.set("cursor", previousState.nextCursor);
    return {
      url: url.toString(),
      pageNumber,
      cacheKey: `external-job-feed-v4:${feed.key}:cursor:${previousState.nextCursor}`,
    };
  }
  return {
    url: previousState.nextUrl,
    pageNumber,
    cacheKey: `external-job-feed-v4:${feed.key}:page:${pageNumber}`,
  };
}

async function fetchFeedPage(feed, previousState) {
  const request = getFeedPageRequest(feed, previousState);
  let cached = null;
  let cacheWarning = "";
  try {
    cached = await getStoredFile(request.cacheKey);
  } catch (error) {
    cacheWarning = `Could not read the ${feed.name} cache: ${error.message}`;
  }
  const isFresh = cached?.savedAt && Date.now() - cached.savedAt < CACHE_DURATION;
  if (isFresh && Array.isArray(cached.jobs) && cached.pagination) {
    return { ...cached, stale: false, warning: cacheWarning };
  }

  const inFlight = inFlightPageRequests.get(request.cacheKey);
  if (inFlight) return inFlight;

  const pageRequest = (async () => {
    try {
      const response = await fetch(request.url, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`Request failed (${response.status}).`);
      const payload = await response.json();
      const jobs = feed.map(payload).filter((job) => job.title && job.company && job.sourceUrl);
      const pagination = getPaginationState(feed, payload, request.pageNumber);
      const pageData = { jobs, pagination };
      try {
        await putStoredFile(request.cacheKey, { ...pageData, savedAt: Date.now() });
      } catch (error) {
        cacheWarning = `Live ${feed.name} jobs loaded, but the browser could not cache them: ${error.message}`;
      }
      return { ...pageData, stale: false, warning: cacheWarning };
    } catch (error) {
      if (Array.isArray(cached?.jobs) && cached.pagination) {
        return {
          ...cached,
          stale: true,
          warning: `${feed.name} could not refresh (${error.message}); showing cached listings that may no longer be active.`,
        };
      }
      throw new Error(error.message);
    }
  })();
  inFlightPageRequests.set(request.cacheKey, pageRequest);
  try {
    return await pageRequest;
  } finally {
    inFlightPageRequests.delete(request.cacheKey);
  }
}

export async function fetchExternalJobsPage(previousFeedStates) {
  if (previousFeedStates === undefined && loadedFeedStates) {
    return {
      jobs: [...loadedJobs.values()],
      feedStates: loadedFeedStates,
      warnings: [],
      hasMore: Object.values(loadedFeedStates).some((state) => state.hasMore),
    };
  }
  const requestedStates = previousFeedStates || {};
  const results = await Promise.all(FEEDS.map(async (feed) => {
    const previousState = requestedStates[feed.key];
    if (previousState && !previousState.hasMore) {
      return { key: feed.key, jobs: [], state: previousState, stale: false, warning: "" };
    }
    try {
      const page = await fetchFeedPage(feed, previousState);
      return {
        key: feed.key,
        jobs: page.jobs.map((job) => ({ ...job, isStale: page.stale })),
        state: { ...page.pagination, retryInitial: false },
        stale: page.stale,
        warning: page.warning,
      };
    } catch (error) {
      return {
        key: feed.key,
        jobs: [],
        state: previousState || { pageNumber: 0, hasMore: true, retryInitial: true },
        stale: false,
        warning: error.message === "The operation was aborted." ? "" : `${feed.name}: ${error.message}`,
      };
    }
  }));
  const feedStates = results.reduce((states, result) => ({ ...states, [result.key]: result.state }), {});
  const warnings = results.map((result) => result.warning).filter(Boolean);
  results.forEach((result) => result.jobs.forEach((job) => loadedJobs.set(job.id, job)));
  loadedFeedStates = { ...(loadedFeedStates || {}), ...feedStates };
  return {
    jobs: [...loadedJobs.values()],
    feedStates: loadedFeedStates,
    warnings,
    hasMore: Object.values(loadedFeedStates).some((state) => state.hasMore),
  };
}
