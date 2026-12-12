import { isProduction } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * The single place HTTP error responses are shaped. Mongoose's own errors are
 * translated here so controllers never have to know what a CastError is, and
 * so a duplicate SKU reads as "SKU already exists" rather than E11000.
 */
// eslint-disable-next-line no-unused-vars -- Express detects error handlers by arity
export function errorHandler(err, req, res, next) {
  let status = err.status ?? 500;
  let message = err.message ?? 'Internal server error';
  let details = err.details;

  if (err.name === 'ValidationError' && err.errors) {
    status = 422;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'field';
    message = `A record with this ${field} already exists`;
    details = [{ field, message: 'must be unique' }];
  }

  if (status >= 500) {
    console.error(err);
  }

  const body = { success: false, message };
  if (details) body.errors = details;
  if (!isProduction && status >= 500) body.stack = err.stack;

  res.status(status).json(body);
}
