import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pool from "./db";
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
import { bootstrapDefaultAccounts } from "./bootstrapAccounts";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: "http://localhost:5173",
  })
);

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "EnterpriseHub API is running",
  });
});

app.get("/api/db-test", async (_req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.json({
      success: true,
      message: "PostgreSQL connection successful",
      databaseTime: result.rows[0].now,
    });
  } catch (error) {
    console.error("Database connection error:", error);

    res.status(500).json({
      success: false,
      message: "PostgreSQL connection failed",
    });
  }
});

app.post("/api/db-init", async (_req, res) => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) UNIQUE NOT NULL,
        description TEXT
      );
    `);

    res.json({
      success: true,
      message: "Roles table created successfully",
    });
  } catch (error) {
    console.error("Database initialization error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to initialize database",
    });
  }
});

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

async function startServer() {
  try {
    await bootstrapDefaultAccounts();
  } catch (error) {
    console.error("Default account bootstrap failed:", error);
  }

  app.listen(PORT, () => {
    console.log(`EnterpriseHub API running on http://localhost:${PORT}`);
  });
}

void startServer();
