import { Response, CookieOptions } from "express";
import { CONFIG_PROVIDER } from "../config";

export const ACCESS_COOKIE = "accessToken";
export const ACCESS_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const BASE_OPTIONS: CookieOptions = {
  httpOnly: true, // not readable by JS — XSS cannot steal the token
  secure: CONFIG_PROVIDER.IS_PROD,
  // Cross-domain frontend in prod needs "none"; "lax" is fine for localhost
  sameSite: CONFIG_PROVIDER.IS_PROD ? "none" : "lax",
};

export function setAccessCookie(res: Response, accessToken: string) {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...BASE_OPTIONS,
    path: "/",
    maxAge: ACCESS_TOKEN_TTL_MS,
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { ...BASE_OPTIONS, path: "/" });
}
