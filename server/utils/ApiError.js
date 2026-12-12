/**
 * An error carrying an HTTP status, so controllers and services can signal
 * "400 because the SKU is taken" without importing anything about Express.
 */
export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    if (details) this.details = details;
  }

  static badRequest(message, details) {
    return new ApiError(400, message, details);
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(404, message);
  }

  static conflict(message, details) {
    return new ApiError(409, message, details);
  }

  static unprocessable(message, details) {
    return new ApiError(422, message, details);
  }

  /** Used when a dependency (database, Gemini) is configured but unavailable. */
  static unavailable(message) {
    return new ApiError(503, message);
  }
}

export default ApiError;
