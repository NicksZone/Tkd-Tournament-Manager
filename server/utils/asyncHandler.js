/**
 * Wraps an async route handler so uncaught errors are forwarded to Express error middleware.
 * Eliminates repetitive try/catch in every controller.
 *
 * Usage:
 *   router.get("/path", asyncHandler(myController));
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
