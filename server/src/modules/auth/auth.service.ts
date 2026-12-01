import { prisma } from "../../lib/prisma";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { CONFIG_PROVIDER } from "../../config";
import { ApiError } from "../../lib/errors";

const JWT_SECRET = CONFIG_PROVIDER.JWT_SECRET as string;
const ACCESS_TOKEN_EXPIRY = "7d";

function toPublicUser(user: {
  id: number;
  email: string;
  isOnboarded: boolean;
}) {
  return { id: user.id, email: user.email, isOnboarded: user.isOnboarded };
}

function signAccessToken(user: { id: number; email: string }) {
  return jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY,
  });
}

/** Signup only creates the account — the user signs in afterwards. */
export async function signup(email: string, password: string) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing)
    throw ApiError.conflict("Email already registered", "EMAIL_TAKEN");

  const hashed = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { email, password: hashed },
  });

  return { user: toPublicUser(user) };
}

/** Login issues a 7-day access token (httpOnly cookie). */
export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw ApiError.unauthorized("Invalid email or password");

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) throw ApiError.unauthorized("Invalid email or password");

  return {
    accessToken: signAccessToken(user),
    user: toPublicUser(user),
  };
}

export async function getMe(userId: number) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw ApiError.unauthorized();
  return toPublicUser(user);
}

export async function completeOnboarding(userId: number) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { isOnboarded: true },
  });
  return toPublicUser(user);
}
