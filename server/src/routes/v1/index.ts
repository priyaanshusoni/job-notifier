import { Router } from "express";
import { authRouter } from "../../modules/auth/auth.router";
import { prefRouter } from "../../modules/preferences/preferences.router";
import { telegramRouter } from "../../modules/telegram/telegram.router";
import { jobsRouter } from "../../modules/jobs/jobs.router";

const v1Router = Router();

v1Router.use("/auth", authRouter);
v1Router.use("/preferences", prefRouter);
v1Router.use("/telegram", telegramRouter);
v1Router.use("/jobs", jobsRouter);

// JSON 404 for unknown /api/v1/* paths
v1Router.use((_req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

export { v1Router };
