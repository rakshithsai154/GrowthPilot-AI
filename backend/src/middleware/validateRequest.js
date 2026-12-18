import { AppError } from '../utils/response.js';

/**
 * Validates req.body, req.query, and/or req.params against Zod schemas.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
export function validateRequest(schemas) {
  return (req, _res, next) => {
    const details = [];

    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;

      const parsed = schema.safeParse(req[part]);
      if (!parsed.success) {
        for (const issue of parsed.error.errors) {
          details.push({
            field: issue.path.join('.') || part,
            issue: issue.message
          });
        }
      } else {
        req[part] = parsed.data;
      }
    }

    if (details.length > 0) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details));
    }

    return next();
  };
}
