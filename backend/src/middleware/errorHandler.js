import multer from 'multer';
import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { deleteReceiptFile } from '../services/file.service.js';

export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

function toApiError(err) {
  if (err instanceof ApiError) return err;

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return ApiError.badRequest(`Receipt file is too large (max ${env.maxUploadBytes / (1024 * 1024)} MB)`);
    }
    return ApiError.badRequest(`Invalid file upload: ${err.message}`);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return ApiError.conflict('A record with this value already exists');
    if (err.code === 'P2025') return ApiError.notFound('Record not found');
    if (err.code === 'P2003') return ApiError.conflict('This record is still referenced by other records');
  }

  if (err?.type === 'entity.parse.failed') return ApiError.badRequest('Request body contains invalid JSON');
  if (err?.type === 'entity.too.large') return ApiError.badRequest('Request body is too large');

  return null;
}

// Central error handler: every error becomes { success: false, error: { message, details? } }.
// Unexpected errors are logged on the server but never leaked to the client.
// eslint-disable-next-line no-unused-vars
export async function errorHandler(err, req, res, _next) {
  // If the request failed after a receipt was saved, remove the orphaned file.
  if (req.file?.filename) await deleteReceiptFile(req.file.filename);

  const apiError = toApiError(err);
  if (!apiError) {
    if (!env.isTest) console.error(err);
    return res
      .status(500)
      .json({ success: false, error: { message: 'Something went wrong. Please try again later.' } });
  }

  res.status(apiError.statusCode).json({
    success: false,
    error: { message: apiError.message, ...(apiError.details && { details: apiError.details }) },
  });
}
