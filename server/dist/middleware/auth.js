"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateToken = exports.getJwtSecret = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = __importDefault(require("../db"));
const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET?.trim();
    return secret || null;
};
exports.getJwtSecret = getJwtSecret;
const isPasswordChangeAllowedRequest = (req) => req.baseUrl === "/api/auth" &&
    ((req.method === "PATCH" && req.path === "/change-password") ||
        // The client must be able to refresh the verified password-change flag
        // before deciding which protected screen to show. No other account action
        // is available until the password has been changed.
        (req.method === "GET" && req.path === "/me"));
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith("Bearer ")
        ? authHeader.split(" ")[1]
        : undefined;
    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Authentication token required",
        });
    }
    const jwtSecret = (0, exports.getJwtSecret)();
    if (!jwtSecret) {
        console.error("JWT_SECRET is not configured.");
        return res.status(500).json({
            success: false,
            message: "Authentication is unavailable.",
        });
    }
    let decoded;
    try {
        decoded = jsonwebtoken_1.default.verify(token, jwtSecret);
    }
    catch {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }
    if (!Number.isInteger(decoded.userId) || decoded.userId <= 0) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }
    void db_1.default
        .query(`SELECT
         users.id,
         roles.name AS role,
         users.must_change_password,
         employees.status AS employee_status,
         employees.department
       FROM users
       JOIN roles ON roles.id = users.role_id
       LEFT JOIN employees ON employees.user_id = users.id
       WHERE users.id = $1`, [decoded.userId])
        .then((result) => {
        const user = result.rows[0];
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token",
            });
        }
        if (user.employee_status === "Inactive") {
            return res.status(403).json({
                success: false,
                message: "This account is inactive.",
            });
        }
        if (user.must_change_password && !isPasswordChangeAllowedRequest(req)) {
            return res.status(403).json({
                success: false,
                code: "PASSWORD_CHANGE_REQUIRED",
                message: "You must change your temporary password before continuing.",
            });
        }
        req.user = {
            userId: user.id,
            role: user.role,
            department: user.department,
        };
        return next();
    })
        .catch((error) => {
        console.error("Authentication lookup error:", error);
        return res.status(500).json({
            success: false,
            message: "Authentication is unavailable.",
        });
    });
};
exports.authenticateToken = authenticateToken;
