"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const inventoryController_1 = require("../controllers/inventoryController");
const auth_1 = require("../middleware/auth");
const authorizeSales_1 = require("../middleware/authorizeSales");
const router = (0, express_1.Router)();
router.use(auth_1.authenticateToken);
// Inventory list and catalogue reads
router.get("/", authorizeSales_1.authorizeSalesOperations, inventoryController_1.listItems);
router.get("/products", authorizeSales_1.authorizeSalesRead, inventoryController_1.listProducts);
// Supplier management: Admin and Sales Manager only
router.get("/suppliers", authorizeSales_1.authorizeSalesManagement, inventoryController_1.listSupplierRecords);
router.get("/suppliers/:id", authorizeSales_1.authorizeSalesManagement, inventoryController_1.getSupplier);
router.post("/suppliers", authorizeSales_1.authorizeSalesManagement, inventoryController_1.createSupplierRecord);
router.put("/suppliers/:id", authorizeSales_1.authorizeSalesManagement, inventoryController_1.updateSupplierRecord);
router.delete("/suppliers/:id", authorizeSales_1.authorizeSalesManagement, inventoryController_1.removeSupplier);
// Inventory movements
router.get("/movements", authorizeSales_1.authorizeSalesOperations, inventoryController_1.listMovements);
router.post("/movements", authorizeSales_1.authorizeSalesOperations, inventoryController_1.createMovement);
// Inventory items
router.post("/items", authorizeSales_1.authorizeSalesOperations, inventoryController_1.createItem);
router.get("/items/:id", authorizeSales_1.authorizeSalesOperations, inventoryController_1.getItem);
router.put("/items/:id", authorizeSales_1.authorizeSalesOperations, inventoryController_1.updateItem);
// Deletion: Admin and Sales Manager only
router.delete("/items/:id", authorizeSales_1.authorizeSalesManagement, inventoryController_1.removeItem);
exports.default = router;
