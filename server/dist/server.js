"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const db_1 = __importDefault(require("./db"));
const auth_1 = __importDefault(require("./routes/auth"));
const attendance_1 = __importDefault(require("./routes/attendance"));
const employees_1 = __importDefault(require("./routes/employees"));
const payroll_1 = __importDefault(require("./routes/payroll"));
const customers_1 = __importDefault(require("./routes/customers"));
const payments_1 = __importDefault(require("./routes/payments"));
const productsServices_1 = __importDefault(require("./routes/productsServices"));
const invoices_1 = __importDefault(require("./routes/invoices"));
const invoiceItems_1 = __importDefault(require("./routes/invoiceItems"));
const inventory_1 = __importDefault(require("./routes/inventory"));
const analytics_1 = __importDefault(require("./routes/analytics"));
const auth_2 = require("./middleware/auth");
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5000;
app.use((0, cors_1.default)({
    origin: "http://localhost:5173",
}));
app.use(express_1.default.json());
app.get("/api/health", (_req, res) => {
    res.json({
        success: true,
        message: "EnterpriseHub API is running",
    });
});
app.get("/api/db-test", async (_req, res) => {
    try {
        const result = await db_1.default.query("SELECT NOW()");
        res.json({
            success: true,
            message: "PostgreSQL connection successful",
            databaseTime: result.rows[0].now,
        });
    }
    catch (error) {
        console.error("Database connection error:", error);
        res.status(500).json({
            success: false,
            message: "PostgreSQL connection failed",
        });
    }
});
app.post("/api/db-init", async (_req, res) => {
    try {
        await db_1.default.query(`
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
    }
    catch (error) {
        console.error("Database initialization error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to initialize database",
        });
    }
});
app.use("/api/auth", auth_1.default);
app.use("/api/attendance", attendance_1.default);
app.use("/api/employees", employees_1.default);
app.use("/api/payroll", payroll_1.default);
app.use("/api/customers", customers_1.default);
app.use("/api/payments", payments_1.default);
app.use("/api/invoices", invoices_1.default);
app.use("/api/invoice-items", invoiceItems_1.default);
app.use("/api/products-services", productsServices_1.default);
app.use("/api/inventory", inventory_1.default);
app.use("/api/analytics", analytics_1.default);
app.get("/api/protected", auth_2.authenticateToken, (req, res) => {
    res.json({
        success: true,
        message: "You accessed a protected route",
        user: req.user,
    });
});
app.listen(PORT, () => {
    console.log(`EnterpriseHub API running on http://localhost:${PORT}`);
});
