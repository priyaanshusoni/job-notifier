import { Request, Response, NextFunction } from "express";
import {
  signup,
  login,
  completeOnboarding,
  getMe,
} from "./auth.service";
import { credentialsSchema } from "../../lib/validation";
import { setAccessCookie, clearAuthCookie } from "../../lib/authCookie";

/** Creates the account only — no session. The user signs in afterwards. */
export async function signupController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { email, password } = credentialsSchema.parse(req.body);
    const result = await signup(email, password);
    res.status(201).json({
      success: true,
      user: result.user,
      message: "Account created — please sign in",
    });
  } catch (err) {
    next(err);
  }
}

/** Issues a 7-day httpOnly access token cookie. */
export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { email, password } = credentialsSchema.parse(req.body);
    const result = await login(email, password);
    setAccessCookie(res, result.accessToken);
    res.status(200).json({ success: true, user: result.user });
  } catch (err) {
    next(err);
  }
}

/** Clears the httpOnly session cookie. */
export async function logoutController(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    clearAuthCookie(res);
    res.status(200).json({ success: true, message: "Logged out" });
  } catch (err) {
    next(err);
  }
}

/** Restores the session from the httpOnly access cookie on page load. */
export async function meController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = await getMe((req as any).user.userId);
    res.status(200).json({ success: true, user });
  } catch (err) {
    next(err);
  }
}

export async function completeOnboardingController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = await completeOnboarding((req as any).user.userId);
    res.status(200).json({ success: true, user });
  } catch (err) {
    next(err);
  }
}
