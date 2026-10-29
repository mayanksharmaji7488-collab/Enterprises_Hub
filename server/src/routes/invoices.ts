
import { Router } from "express";

import {
  create,
  getById,
  list,
  remove,
  update,
} from "../controllers/invoiceController";

import { authenticateToken } from "../middleware/auth";
import {
  authorizeSalesManagement,
  authorizeSalesOperations,
} from "../middleware/authorizeSales";

const router = Router();

router.use(authenticateToken);

// List invoices
router.get("/", authorizeSalesOperations, list);

// Get invoice
router.get("/:id", authorizeSalesOperations, getById);

// Create invoice
router.post("/", authorizeSalesOperations, create);

// Update invoice
router.put("/:id", authorizeSalesOperations, update);

// Delete invoice: Admin and Sales Manager only
router.delete("/:id", authorizeSalesManagement, remove);

export default router;
