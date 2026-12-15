import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import profileRoutes from "./routes/profiles.js";
import studentRoutes from "./routes/student.js";
import employerRoutes from "./routes/employer.js";
import adminRoutes from "./routes/admin.js";

const app = express();

app.use(express.json());

const configuredOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173,http://localhost:5174")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || configuredOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(Object.assign(
      new Error("Origin is not allowed by CORS."),
      { status: 403 }
    ));
  },
}));

app.get("/api/health", (request, response) => {
  response.json({
    status: "ok",
    service: "careernest-backend",
  });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/profiles", profileRoutes);
app.use("/api/v1/student", studentRoutes);
app.use("/api/v1/employer", employerRoutes);
app.use("/api/v1/admin", adminRoutes);

app.use((request, response) => {
  response.status(404).json({
    error: "Not found",
  });
});

app.use((error, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  console.error("CareerNest backend error:", {
    code: error?.code,
    status: error?.status,
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
  });

  const status = error.status || 500;
  response.status(status).json({
    error: status >= 500 ? "Internal server error" : error.message,
  });
});

export default app;
