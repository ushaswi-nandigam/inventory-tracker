/**
 * Wraps an async route handler so a rejected promise reaches the central error
 * handler instead of becoming an unhandled rejection. Every async controller is
 * wrapped in this, which is why no controller needs its own try/catch.
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export default asyncHandler;
