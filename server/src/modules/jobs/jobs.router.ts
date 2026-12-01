import { Router, Request, Response, NextFunction } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import {
  runJobPipeline,
  runJobPipelineForUser,
} from "../scheduler/scheduler.service";
import { JobsService } from "./jobs.service";

const jobsRouter = Router();

// Cron trigger endpoint (used by external scheduler / Vercel Cron)
jobsRouter.get(
  "/cron",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (
        process.env.CRON_SECRET &&
        authHeader !== `Bearer ${process.env.CRON_SECRET}`
      ) {
        return res
          .status(401)
          .json({ success: false, message: "Unauthorized cron request" });
      }
      const result = await runJobPipeline();
      res.json({
        success: true,
        message: "Job pipeline executed successfully",
        result,
      });
    } catch (err) {
      next(err);
    }
  },
);

jobsRouter.use(authMiddleware);

// Manually trigger the job pipeline for the authenticated user
jobsRouter.post(
  "/trigger",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user.userId;
      const stats = await runJobPipelineForUser(userId);
      res.json({ success: true, message: "Pipeline ran successfully", stats });
    } catch (err) {
      next(err);
    }
  },
);

jobsRouter.get("/history", async (req, res, next) => {
  try {
    const userId = (req as any).user.userId;
    const data = await JobsService.getHistory(userId, {
      minScore: req.query.minScore ? Number(req.query.minScore) : undefined,
      source: req.query.source as string | undefined,
      matchedOnly:
        req.query.matched === undefined
          ? true
          : req.query.matched === "true",
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export { jobsRouter };
