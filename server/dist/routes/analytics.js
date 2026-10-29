"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const analyticsController_1 = require("../controllers/analyticsController");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.use(auth_1.authenticateToken);
const authorizeAnalyticsAccess = (req, res, next) => {
    if (!req.user) {
        return res.status(403).json({
            success: false,
            message: "You do not have permission to access analytics",
        });
    }
    if (req.user.role === "Admin") {
        return next();
    }
    const department = req.user.department
        ?.trim()
        .toLowerCase()
        .replace(/\s+department$/, "");
    if ((req.user.role === "Manager" || req.user.role === "Employee") &&
        department === "analytics") {
        return next();
    }
    return res.status(403).json({
        success: false,
        message: "You do not have permission to access analytics",
    });
};
router.get("/", authorizeAnalyticsAccess, analyticsController_1.getAnalytics);
exports.default = router;
