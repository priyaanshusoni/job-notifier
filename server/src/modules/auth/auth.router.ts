import { Router } from "express";
import {
  signupController,
  loginController,
  logoutController,
  meController,
  completeOnboardingController,
} from "./auth.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";

const authRouter = Router();

authRouter.post("/signup", signupController);
authRouter.post("/login", loginController);
authRouter.post("/logout", logoutController);
authRouter.get("/me", authMiddleware, meController);
authRouter.patch(
  "/complete-onboarding",
  authMiddleware,
  completeOnboardingController,
);

export { authRouter };
