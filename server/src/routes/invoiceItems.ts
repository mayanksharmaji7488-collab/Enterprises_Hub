
import { Router } from "express";

import {
  create,
  getById,
  list,
  listByInvoice,
  remove,
  update,
} from "../controllers/invoiceItemController";

import { authenticateToken } from "../middleware/auth";
import {
  authorizeSalesManagement,
  authorizeSalesOperations,
} from "../middleware/authorizeSales";

const router = Router();

router.use(authenticateToken);

// List all invoice items
router.get("/", authorizeSalesOperations, list);

// List items for a specific invoice
router.get("/invoice/:invoiceId", authorizeSalesOperations, listByInvoice);

// Get an invoice item
router.get("/:id", authorizeSalesOperations, getById);

// Create an invoice item
router.post("/", authorizeSalesOperations, create);

// Update an invoice item
router.put("/:id", authorizeSalesOperations, update);

// Delete an invoice item: Admin and Sales Manager only
router.delete("/:id", authorizeSalesManagement, remove);

export default router;
