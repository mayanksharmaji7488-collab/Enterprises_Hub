
import { Router } from "express";

import {
  createItem,
  createMovement,
  createSupplierRecord,
  getItem,
  getSupplier,
  listItems,
  listMovements,
  listProducts,
  listSupplierRecords,
  removeItem,
  removeSupplier,
  updateItem,
  updateSupplierRecord,
} from "../controllers/inventoryController";

import { authenticateToken } from "../middleware/auth";
import {
  authorizeSalesManagement,
  authorizeSalesOperations,
  authorizeSalesRead,
} from "../middleware/authorizeSales";

const router = Router();

router.use(authenticateToken);

// Inventory list and catalogue reads
router.get("/", authorizeSalesOperations, listItems);
router.get("/products", authorizeSalesRead, listProducts);

// Supplier management: Admin and Sales Manager only
router.get("/suppliers", authorizeSalesManagement, listSupplierRecords);
router.get("/suppliers/:id", authorizeSalesManagement, getSupplier);
router.post("/suppliers", authorizeSalesManagement, createSupplierRecord);
router.put("/suppliers/:id", authorizeSalesManagement, updateSupplierRecord);
router.delete("/suppliers/:id", authorizeSalesManagement, removeSupplier);

// Inventory movements
router.get("/movements", authorizeSalesOperations, listMovements);
router.post("/movements", authorizeSalesOperations, createMovement);

// Inventory items
router.post("/items", authorizeSalesOperations, createItem);
router.get("/items/:id", authorizeSalesOperations, getItem);
router.put("/items/:id", authorizeSalesOperations, updateItem);

// Deletion: Admin and Sales Manager only
router.delete("/items/:id", authorizeSalesManagement, removeItem);

export default router;
