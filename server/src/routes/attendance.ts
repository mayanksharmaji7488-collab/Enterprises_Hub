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

router.get("/summary", authorizeRole("Admin", "Manager"), getAttendanceSummary);
router.post("/check-in", authorizeRole("Admin", "Employee"), employeeCheckIn);
router.post("/check-out", authorizeRole("Admin", "Employee"), employeeCheckOut);
router.get("/me", authorizeRole("Admin", "Employee"), getMyAttendance);

router.get("/", authorizeRole("Admin", "Manager"), listAttendance);
router.get("/:id", authorizeRole("Admin", "Manager"), getAttendance);
router.post("/", authorizeRole("Admin", "Manager"), createAttendance);
router.put("/:id", authorizeRole("Admin", "Manager"), updateAttendance);
router.delete("/:id", authorizeRole("Admin"), deleteAttendance);

export default router;
