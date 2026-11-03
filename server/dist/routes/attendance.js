"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const attendanceController_1 = require("../controllers/attendanceController");
const auth_1 = require("../middleware/auth");
const authorizeRole_1 = require("../middleware/authorizeRole");
const router = (0, express_1.Router)();
router.use(auth_1.authenticateToken);
// Administrative attendance management is intentionally Admin-only. Managers
// use the same self-service endpoints as Employees, scoped by the token's
// linked employee profile.
router.get("/summary", (0, authorizeRole_1.authorizeRole)("Admin"), attendanceController_1.getAttendanceSummary);
router.post("/check-in", (0, authorizeRole_1.authorizeRole)("Admin", "Manager", "Employee"), attendanceController_1.employeeCheckIn);
router.post("/check-out", (0, authorizeRole_1.authorizeRole)("Admin", "Manager", "Employee"), attendanceController_1.employeeCheckOut);
router.get("/me", (0, authorizeRole_1.authorizeRole)("Admin", "Manager", "Employee"), attendanceController_1.getMyAttendance);
router.get("/", (0, authorizeRole_1.authorizeRole)("Admin"), attendanceController_1.listAttendance);
router.get("/:id", (0, authorizeRole_1.authorizeRole)("Admin"), attendanceController_1.getAttendance);
router.post("/", (0, authorizeRole_1.authorizeRole)("Admin"), attendanceController_1.createAttendance);
router.put("/:id", (0, authorizeRole_1.authorizeRole)("Admin"), attendanceController_1.updateAttendance);
router.delete("/:id", (0, authorizeRole_1.authorizeRole)("Admin"), attendanceController_1.deleteAttendance);
exports.default = router;
