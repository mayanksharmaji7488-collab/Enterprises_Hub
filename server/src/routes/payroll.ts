import { Router } from "express";
import {
  createPayroll,
  deletePayroll,
  getMyPayroll,
  getPayroll,
  getPayrollCalculation,
  getPayrollEmployees,
  getPayrollSummary,
  listPayroll,
  updatePayroll,
} from "../controllers/payrollController";
import { authenticateToken } from "../middleware/auth";
import { authorizeRole } from "../middleware/authorizeRole";
import {
  authorizeOwnFinancePayroll,
  authorizePayrollManagement,
  authorizePayrollWrite,
} from "../middleware/authorizePayroll";

const router = Router();

router.use(authenticateToken);

router.get("/summary", authorizePayrollManagement, getPayrollSummary);
router.get("/calculate", authorizePayrollManagement, getPayrollCalculation);
router.get("/employees", authorizePayrollManagement, getPayrollEmployees);
router.get("/me", authorizeOwnFinancePayroll, getMyPayroll);

router.get("/", authorizePayrollManagement, listPayroll);
router.get("/:id", authorizePayrollManagement, getPayroll);
router.post("/", authorizePayrollWrite, createPayroll);
router.put("/:id", authorizePayrollWrite, updatePayroll);
router.delete("/:id", authorizeRole("Admin"), deletePayroll);

export default router;
