export const PAGE_SIZES = [10, 20, 50];

export function getPagination(request, response) {
  const page = request.query.page === undefined ? 1 : Number(request.query.page);
  const pageSize = request.query.pageSize === undefined ? 10 : Number(request.query.pageSize);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000
      || !PAGE_SIZES.includes(pageSize)) {
    response.status(400).json({ error: "page must be a positive integer and pageSize must be 10, 20, or 50." });
    return null;
  }
  return {
    page,
    pageSize,
    start: (page - 1) * pageSize,
    end: page * pageSize - 1,
  };
}

export function hasPagination(request) {
  return ["page", "pageSize", "search", "status"].some((key) => request.query[key] !== undefined);
}

export function paginatedResponse(items, total, pagination) {
  return {
    items,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages: Math.ceil(total / pagination.pageSize),
  };
}

export function normalizeSearch(value) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 100).replace(/[%,()\\"]/g, " ");
}
