import { Router } from "express";
import {
  addEmployee,
  addDepartment,
  createExistingEmployeeAccount,
  changeEmployeeRole,
  editEmployee,
  getEmployee,
  listEmployees,
  listDepartments,
  removeEmployee,
} from "../controllers/employeeController";
import { authenticateToken } from "../middleware/auth";
import { authorizeRole } from "../middleware/authorizeRole";

const router = Router();

router.use(authenticateToken);

router.get("/", authorizeRole("Admin", "Manager"), listEmployees);
router.get("/departments", authorizeRole("Admin", "Manager"), listDepartments);
router.post("/departments", authorizeRole("Admin"), addDepartment);
router.get("/:id", authorizeRole("Admin", "Manager"), getEmployee);
router.post("/", authorizeRole("Admin"), addEmployee);
router.put("/:id", authorizeRole("Admin", "Manager"), editEmployee);
router.patch("/:id/role", authorizeRole("Admin"), changeEmployeeRole);
router.delete("/:id", authorizeRole("Admin"), removeEmployee);
router.post("/:id/accounts", authorizeRole("Admin"), createExistingEmployeeAccount);
router.post("/:id/create-account", authorizeRole("Admin"), createExistingEmployeeAccount);

export default router;
