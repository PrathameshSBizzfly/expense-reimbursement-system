import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { publicUserSelect } from '../utils/serializers.js';

// Used when the email does not exist, so a failed login takes the same time
// either way and does not reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('timing-attack-protection', 10);

export function hashPassword(plain) {
  return bcrypt.hash(plain, env.bcryptRounds);
}

export function signToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });
}

export async function login(email, password) {
  const record = await prisma.user.findUnique({ where: { email }, select: { id: true, password: true } });
  const passwordOk = await bcrypt.compare(password, record?.password ?? DUMMY_HASH);
  if (!record || !passwordOk) throw ApiError.unauthorized('Invalid email or password');

  const user = await prisma.user.findUnique({ where: { id: record.id }, select: publicUserSelect });
  return { user, token: signToken(user) };
}
