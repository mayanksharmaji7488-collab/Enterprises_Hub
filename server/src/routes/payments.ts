
import { Router } from "express";

import {
  create,
  getById,
  getByInvoice,
  list,
  remove,
  update,
} from "../controllers/paymentController";

import { authenticateToken } from "../middleware/auth";
import {
  authorizeSalesManagement,
  authorizeSalesOperations,
} from "../middleware/authorizeSales";

const router = Router();

router.use(authenticateToken);

// List payments
router.get("/", authorizeSalesOperations, list);

// Keep this route before /:id
router.get("/invoice/:invoiceId", authorizeSalesOperations, getByInvoice);

// Get payment
router.get("/:id", authorizeSalesOperations, getById);

// Create payment
router.post("/", authorizeSalesOperations, create);

// Update payment
router.put("/:id", authorizeSalesOperations, update);

// Delete payment: Admin and Sales Manager only
router.delete("/:id", authorizeSalesManagement, remove);

export default router;
