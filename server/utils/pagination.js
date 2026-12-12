/**
 * The ?page=&limit=&sort= contract shared by every list endpoint.
 * limit is capped so a client cannot ask for the whole collection at once.
 */
export function parseListOptions(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit, sort: query.sort ?? '-createdAt' };
}

/**
 * Case-insensitive partial match across the given fields.
 *
 * Regex rather than a $text index, because users search for fragments:
 * "WID" has to find "WIDGET-001", and $text only matches whole terms.
 * The input is escaped so a stray "(" or "*" cannot break the query.
 */
export function buildSearchFilter(search, fields) {
  if (!search || fields.length === 0) return null;

  const escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(escaped, 'i');
  return { $or: fields.map((field) => ({ [field]: pattern })) };
}

export function paginationMeta({ page, limit, total }) {
  return { page, limit, total, pages: Math.ceil(total / limit) || 1 };
}
