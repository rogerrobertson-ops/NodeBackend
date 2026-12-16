export const MAX_TITLE_LENGTH = 200;

export class ValidationError extends Error {
  constructor(errors) {
    super('Validation failed');
    this.status = 400;
    this.errors = errors;
  }
}

/**
 * Checks a task payload. With `partial`, fields may be left out (PATCH);
 * otherwise `title` is required (POST). Returns only the known, validated fields.
 */
export function validateTask(body, { partial = false } = {}) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError({ body: 'must be a JSON object' });
  }

  const errors = {};
  const result = {};

  if ('title' in body || !partial) {
    const title = typeof body.title === 'string' ? body.title.trim() : body.title;
    if (typeof title !== 'string' || title.length === 0) {
      errors.title = 'is required';
    } else if (title.length > MAX_TITLE_LENGTH) {
      errors.title = `must be at most ${MAX_TITLE_LENGTH} characters`;
    } else {
      result.title = title;
    }
  }

  if ('done' in body) {
    if (typeof body.done !== 'boolean') {
      errors.done = 'must be true or false';
    } else {
      result.done = body.done;
    }
  }

  if (partial && Object.keys(result).length === 0 && Object.keys(errors).length === 0) {
    errors.body = 'nothing to update: send title and/or done';
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError(errors);
  }
  return result;
}
