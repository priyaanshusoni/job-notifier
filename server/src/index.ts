import "./config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { ErrorHandler } from "./middlewares/error.middleware";
import { startScheduler } from "./modules/scheduler/scheduler.service";
import { healthRouter } from "./modules/health/health.router";
import { logger } from "./lib/logger";
import { CONFIG_PROVIDER } from "./config";
import { v1Router } from "./routes/v1";
const app = express();
const PORT = CONFIG_PROVIDER.PORT;
const ALLOWED_ORIGINS = CONFIG_PROVIDER.ALLOWED_ORIGINS;

app.use(cors({ origin: ALLOWED_ORIGINS, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "256kb" }));

app.use("/api/health", healthRouter);
app.use("/api/v1", v1Router);

// --- Error Handler ---
app.use(ErrorHandler);

startScheduler();

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});

export default app;
export { app };
