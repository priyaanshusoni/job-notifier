import { Router } from "express";
import { prisma } from "../../lib/prisma";

const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      message: "Server is healthy",
      timestamp: new Date(),
    });
  } catch {
    res.status(503).json({ success: false, message: "Database unreachable" });
  }
});

export { healthRouter };
