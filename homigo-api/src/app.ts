import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { json, urlencoded } from "express";
import { env } from "./config/env";
import { setupCronJobs } from "./jobs/scheduler";

// Routes
import authRoutes from "./routes/auth";
import propertyRoutes from "./routes/properties";
import bookingRoutes from "./routes/bookings";
import reviewRoutes from "./routes/reviews";
import reportsRouter from "./routes/reports";
import categoriesRouter from "./routes/categories";
import facilitiesRouter from "./routes/facilities";
import roomsRouter from "./routes/rooms";
import geoRoutes from "./routes/geo";
import userRoutes from "./routes/user";
import uploadRoutes from "./routes/upload";
import seasonRatesRouter from "./routes/season-rates";
import availabilityRouter from "./routes/availability";
import tenantRoutes from "./routes/tenant";



if (
  process.env.NODE_ENV === "production" ||
  process.env.ENABLE_CRON === "true"
) {
  setupCronJobs();
}

const app = express();

// Middlewares
app.use(helmet());
app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "http://localhost:3001",
      "http://127.0.0.1:3000",
      process.env.FRONTEND_URL || "",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(morgan("dev"));
app.use(json({ limit: "2mb" }));
app.use(urlencoded({ extended: true }));

// Health check
app.get("/health", (_req, res) =>
  res.json({ status: "ok", timestamp: new Date().toISOString() })
);

// Routes
app.use("/auth", authRoutes);
app.use("/properties", propertyRoutes);
app.use("/bookings", bookingRoutes);
app.use("/reviews", reviewRoutes);
app.use("/season-rates", seasonRatesRouter);
app.use("/availability", availabilityRouter);
app.use("/reports", reportsRouter);
app.use("/categories", categoriesRouter);
app.use("/facilities", facilitiesRouter);
app.use("/users", userRoutes);
app.use("/upload", uploadRoutes);
app.use("/geo", geoRoutes);
app.use("/tenant", tenantRoutes);
app.use("/rooms", roomsRouter);
app.use("/tenant/properties", tenantRoutes);

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("❌ Global Error:", err);
  
  const status = err.status || 500;
  const message = err.message || "Internal Server Error";
  
  res.status(status).json({
    status: "error",
    statusCode: status,
    message: message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
});

export default app;
