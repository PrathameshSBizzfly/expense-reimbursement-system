import { ApiError } from '../utils/ApiError.js';

function formatIssues(error) {
  return error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
}

/**
 * Validates req.params / req.query / req.body with Zod schemas.
 * The parsed (sanitized, type-converted) values are placed on req.validated.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    req.validated = req.validated || {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = formatIssues(result.error);
        throw ApiError.badRequest(details[0]?.message || 'Invalid request', details);
      }
      req.validated[part] = result.data;
    }
    next();
  };
}
