import { validationResult } from 'express-validator';

import { ApiError } from './ApiError.js';

/**
 * Turns express-validator's result into the project's single error shape.
 *
 * A bad path parameter and a bad payload are different failures:
 * `/products/xyz` is a malformed request line (400), while a well-formed URL
 * carrying an invalid body is unprocessable (422). Collapsing both into one
 * status would make a typo'd id look like a problem with the data.
 */
export function assertValid(req) {
  const result = validationResult(req);
  if (result.isEmpty()) return;

  const errors = result.array();
  const status = errors.some((e) => e.location === 'params') ? 400 : 422;

  throw new ApiError(
    status,
    'Validation failed',
    errors.map((e) => ({ field: e.path, message: e.msg })),
  );
}

export default assertValid;
