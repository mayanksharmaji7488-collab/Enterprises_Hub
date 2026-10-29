
import { Router } from "express";

import {
  create,
  getById,
  list,
  remove,
  update,
} from "../controllers/productServiceController";

import { authenticateToken } from "../middleware/auth";
import {
  authorizeSalesManagement,
  authorizeSalesRead,
} from "../middleware/authorizeSales";

const router = Router();

router.use(authenticateToken);

// View product/service catalogue: Admin, Sales Manager, Sales Employee
router.get("/", authorizeSalesRead, list);

router.get("/:id", authorizeSalesRead, getById);

// Create: Admin and Sales Manager only
router.post("/", authorizeSalesManagement, create);

// Update: Admin and Sales Manager only
router.put("/:id", authorizeSalesManagement, update);

// Delete: Admin and Sales Manager only
router.delete("/:id", authorizeSalesManagement, remove);

export default router;
