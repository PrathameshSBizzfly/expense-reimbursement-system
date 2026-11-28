import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { publicUserSelect } from '../utils/serializers.js';

export const AUTH_COOKIE = 'ers_token';

function extractToken(req) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  return req.cookies?.[AUTH_COOKIE];
}

/**
 * Verifies the JWT (from the httpOnly cookie or an "Authorization: Bearer" header)
 * and loads the CURRENT user from the database. Role checks therefore always use
 * the role stored in the database, never a value supplied by the client.
 */
export async function authenticate(req, _res, next) {
  const token = extractToken(req);
  if (!token) throw ApiError.unauthorized('Authentication required');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch (error) {
    throw ApiError.unauthorized(
      error.name === 'TokenExpiredError'
        ? 'Your session has expired. Please log in again.'
        : 'Invalid authentication token',
    );
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId)) throw ApiError.unauthorized('Invalid authentication token');

  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) throw ApiError.unauthorized('Your account no longer exists');
  if (user.status !== 'ACTIVE') throw ApiError.unauthorized('Your account is not active');

  req.user = user;
  next();
}

/** Allows the request only if the authenticated user has one of the given roles. */
export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) throw ApiError.unauthorized();
    if (!roles.includes(req.user.role)) {
      throw ApiError.forbidden('You do not have permission to access this resource');
    }
    next();
  };
}
