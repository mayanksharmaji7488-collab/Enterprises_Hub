import { Router } from "express";
import {
  createAttendance,
  deleteAttendance,
  employeeCheckIn,
  employeeCheckOut,
  getAttendance,
  getAttendanceSummary,
  getMyAttendance,
  listAttendance,
  updateAttendance,
} from "../controllers/attendanceController";
import { authenticateToken } from "../middleware/auth";
import { authorizeRole } from "../middleware/authorizeRole";

const router = Router();

router.use(authenticateToken);

// Administrative attendance management is intentionally Admin-only. Managers
// use the same self-service endpoints as Employees, scoped by the token's
// linked employee profile.
router.get("/summary", authorizeRole("Admin"), getAttendanceSummary);
router.post("/check-in", authorizeRole("Admin", "Manager", "Employee"), employeeCheckIn);
router.post("/check-out", authorizeRole("Admin", "Manager", "Employee"), employeeCheckOut);
router.get("/me", authorizeRole("Admin", "Manager", "Employee"), getMyAttendance);

router.get("/", authorizeRole("Admin"), listAttendance);
router.get("/:id", authorizeRole("Admin"), getAttendance);
router.post("/", authorizeRole("Admin"), createAttendance);
router.put("/:id", authorizeRole("Admin"), updateAttendance);
router.delete("/:id", authorizeRole("Admin"), deleteAttendance);

export default router;
