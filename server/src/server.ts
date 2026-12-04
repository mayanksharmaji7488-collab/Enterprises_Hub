import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose, { connectDB } from "./db";
import { ensureDefaultRoles } from "./schemas";
import authRoutes from "./routes/auth";
import attendanceRoutes from "./routes/attendance";
import employeeRoutes from "./routes/employees";
import payrollRoutes from "./routes/payroll";
import customerRoutes from "./routes/customers";
import paymentRoutes from "./routes/payments";
import productServiceRoutes from "./routes/productsServices";
import invoiceRoutes from "./routes/invoices";
import invoiceItemRoutes from "./routes/invoiceItems";
import inventoryRoutes from "./routes/inventory";
import analyticsRoutes from "./routes/analytics";
import { authenticateToken, AuthRequest } from "./middleware/auth";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const HOST = "0.0.0.0";
const isProduction = process.env.NODE_ENV === "production";

const configuredOrigins = process.env.CLIENT_ORIGIN?.split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);
const allowedOrigins =
  configuredOrigins && configuredOrigins.length > 0
    ? configuredOrigins
    : isProduction
      ? []
      : ["http://localhost:5173"];

const validateStartupConfiguration = () => {
  const missing = [
    !process.env.MONGODB_URI?.trim() && !process.env.MONGO_URL?.trim()
      ? "MONGODB_URI"
      : null,
    !process.env.JWT_SECRET?.trim() ? "JWT_SECRET" : null,
    isProduction && allowedOrigins.length === 0 ? "CLIENT_ORIGIN" : null,
  ].filter((name): name is string => Boolean(name));

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
};

app.set("trust proxy", 1);

app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header include Render health checks and
      // same-service tools; browser traffic must match an explicit allowlist.
      if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ""))) {
        return callback(null, true);
      }

      return callback(new Error("Origin is not allowed by CORS"));
    },
  })
);

app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "EnterpriseHub API is running",
  });
});

// These diagnostics are useful while developing, but must never expose
// database metadata or initialization operations on a public deployment.
if (!isProduction) {
  app.get("/api/db-test", async (_req, res) => {
    try {
      if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
        await connectDB();
      }

      await mongoose.connection.db!.admin().ping();
      return res.json({ success: true, message: "MongoDB connection successful" });
    } catch (error) {
      console.error("Database connection error:", error);
      return res.status(500).json({ success: false, message: "MongoDB connection failed" });
    }
  });

  app.post("/api/db-init", async (_req, res) => {
    try {
      if (mongoose.connection.readyState !== 1) {
        await connectDB();
      }

      await ensureDefaultRoles();
      return res.json({
        success: true,
        message: "Default roles and collections initialized successfully",
      });
    } catch (error) {
      console.error("Database initialization error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to initialize database",
      });
    }
  });
}

app.use("/api/auth", authRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/invoice-items", invoiceItemRoutes);
app.use("/api/products-services", productServiceRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/analytics", analyticsRoutes);
app.get(
  "/api/protected",
  authenticateToken,
  (req: AuthRequest, res) => {
    res.json({
      success: true,
      message: "You accessed a protected route",
      user: req.user,
    });
  }
);

const startServer = async () => {
  try {
    validateStartupConfiguration();
    await connectDB();
    await ensureDefaultRoles();

    const server = app.listen(PORT, HOST, () => {
      console.log(`EnterpriseHub API listening on ${HOST}:${PORT}`);
    });

    const shutdown = (signal: string) => {
      console.log(`${signal} received; closing server.`);
      server.close(async (closeError) => {
        if (closeError) {
          console.error("HTTP server shutdown error:", closeError);
          process.exit(1);
        }

        await mongoose.disconnect();
        process.exit(0);
      });
    };

    process.once("SIGTERM", () => shutdown("SIGTERM"));
    process.once("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

void startServer();
