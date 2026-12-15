// Input validation and pagination parsing for issue routes.

export const VALID_SEVERITIES = ['low', 'medium', 'high'];
export const VALID_STATUSES = ['open', 'in_progress', 'closed'];

/**
 * Validate an issue payload.
 * When `partial` is false (POST), `title` is required (>= 3 trimmed chars).
 * `severity` defaults to 'medium' and `status` defaults to 'open' on POST.
 * Returns { valid, errors, data }.
 */
export function validateIssueInput(body, { partial = false } = {}) {
  return { valid: false, errors: ['Not implemented'], data: {} };
}

/**
 * Parse `page` (>= 1, default 1) and `limit` (clamped 1..50, default 10)
 * from req.query.
 */
export function parsePagination(query = {}) {
  return { page: 1, limit: 10 };
}
