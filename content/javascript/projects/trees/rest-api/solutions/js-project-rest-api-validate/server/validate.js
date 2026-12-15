export const VALID_SEVERITIES = ['low', 'medium', 'high'];
export const VALID_STATUSES = ['open', 'in_progress', 'closed'];

export function validateIssueInput(body, { partial = false } = {}) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];
  const data = {};

  if (!partial || input.title !== undefined) {
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (title.length < 3) errors.push('title must be at least 3 characters');
    else data.title = title;
  }

  if (input.severity !== undefined) {
    if (!VALID_SEVERITIES.includes(input.severity)) {
      errors.push('severity must be low, medium, or high');
    } else {
      data.severity = input.severity;
    }
  } else if (!partial) {
    data.severity = 'medium';
  }

  if (input.status !== undefined) {
    if (!VALID_STATUSES.includes(input.status)) {
      errors.push('status must be open, in_progress, or closed');
    } else {
      data.status = input.status;
    }
  } else if (!partial) {
    data.status = 'open';
  }

  return { valid: errors.length === 0, errors, data };
}

export function parsePagination(query = {}) {
  const rawPage = Number(query?.page);
  const rawLimit = Number(query?.limit);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(50, rawLimit) : 10;
  return { page, limit };
}
