"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcrypt_1 = __importDefault(require("bcrypt"));
const db_1 = __importDefault(require("../db"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.post("/register", async (req, res) => {
    return res.status(403).json({
        success: false,
        message: "Public registration is disabled. Please contact your EnterpriseHub administrator.",
    });
});
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;
        if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }
        const jwtSecret = (0, auth_1.getJwtSecret)();
        if (!jwtSecret) {
            console.error("JWT_SECRET is not configured.");
            return res.status(500).json({
                success: false,
                message: "Authentication is unavailable.",
            });
        }
        const result = await db_1.default.query(`SELECT
        users.id,
        users.name,
        users.email,
        users.password_hash,
        users.must_change_password,
        employees.status AS employee_status,
        employees.department,
        roles.name AS role
       FROM users
       JOIN roles ON users.role_id = roles.id
       LEFT JOIN employees ON employees.user_id = users.id
       WHERE LOWER(users.email) = LOWER($1)`, [email.trim()]);
        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }
        const user = result.rows[0];
        const passwordMatch = await bcrypt_1.default.compare(password, user.password_hash);
        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }
        if (user.employee_status === "Inactive") {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }
        const token = jsonwebtoken_1.default.sign({
            userId: user.id,
            role: user.role,
        }, jwtSecret, {
            expiresIn: "1h",
        });
        res.json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                department: user.department,
                mustChangePassword: user.must_change_password,
            },
        });
    }
    catch (error) {
        console.error("Login error:", error);
        res.status(500).json({
            success: false,
            message: "Server error",
        });
    }
});
router.get("/me", auth_1.authenticateToken, async (req, res) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required.",
            });
        }
        const result = await db_1.default.query(`SELECT
           users.id,
           users.name,
           users.email,
           users.must_change_password AS "mustChangePassword",
           roles.name AS role,
           employees.department
         FROM users
         JOIN roles ON users.role_id = roles.id
         LEFT JOIN employees ON employees.user_id = users.id
         WHERE users.id = $1`, [userId]);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }
        return res.json({
            success: true,
            user: result.rows[0],
        });
    }
    catch (error) {
        console.error("Fetch current user error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch user profile.",
        });
    }
});
router.patch("/me", auth_1.authenticateToken, async (req, res) => {
    try {
        const userId = req.user?.userId;
        const { name } = req.body;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required.",
            });
        }
        if (typeof name !== "string" || name.trim().length === 0) {
            return res.status(400).json({
                success: false,
                message: "Name is required.",
            });
        }
        const normalizedName = name.trim().replace(/\s+/g, " ");
        const [firstName, ...lastNameParts] = normalizedName.split(" ");
        const lastName = lastNameParts.join(" ");
        // A linked employee profile is the source used by attendance, payroll,
        // and employee management. Update it with the account profile in the
        // same statement so every panel shows the same identity.
        const result = await db_1.default.query(`WITH updated_user AS (
           UPDATE users
           SET name = $1
           WHERE id = $2
           RETURNING id, name, email, role_id, must_change_password
         ),
         updated_employee AS (
           UPDATE employees
           SET first_name = $3,
               last_name = $4,
               updated_at = CURRENT_TIMESTAMP
           WHERE user_id = (SELECT id FROM updated_user)
           RETURNING id
         )
         SELECT
           updated_user.id,
           updated_user.name,
           updated_user.email,
           updated_user.must_change_password AS "mustChangePassword",
           roles.name AS role,
           employees.department
         FROM updated_user
         JOIN roles ON roles.id = updated_user.role_id
         LEFT JOIN employees ON employees.user_id = updated_user.id`, [normalizedName, userId, firstName, lastName]);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }
        return res.json({
            success: true,
            message: "Profile updated successfully.",
            user: result.rows[0],
        });
    }
    catch (error) {
        console.error("Update profile error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update profile.",
        });
    }
});
router.patch("/change-password", auth_1.authenticateToken, async (req, res) => {
    try {
        const userId = req.user?.userId;
        const { currentPassword, newPassword } = req.body;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required.",
            });
        }
        if (typeof currentPassword !== "string" || currentPassword.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Current password is required.",
            });
        }
        if (typeof newPassword !== "string" || newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 8 characters long.",
            });
        }
        const result = await db_1.default.query(`SELECT id, password_hash
         FROM users
         WHERE id = $1`, [userId]);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found.",
            });
        }
        const user = result.rows[0];
        const currentPasswordMatches = await bcrypt_1.default.compare(currentPassword, user.password_hash);
        if (!currentPasswordMatches) {
            return res.status(400).json({
                success: false,
                message: "Current password is incorrect.",
            });
        }
        const newPasswordMatches = await bcrypt_1.default.compare(newPassword, user.password_hash);
        if (newPasswordMatches) {
            return res.status(400).json({
                success: false,
                message: "New password must be different from the current password.",
            });
        }
        const newPasswordHash = await bcrypt_1.default.hash(newPassword, 10);
        await db_1.default.query(`UPDATE users
         SET password_hash = $1,
             must_change_password = FALSE
         WHERE id = $2`, [newPasswordHash, userId]);
        return res.json({
            success: true,
            message: "Password changed successfully.",
        });
    }
    catch (error) {
        console.error("Change password error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to change password.",
        });
    }
});
exports.default = router;
