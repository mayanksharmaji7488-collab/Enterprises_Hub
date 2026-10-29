"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const invoiceController_1 = require("../controllers/invoiceController");
const auth_1 = require("../middleware/auth");
const authorizeSales_1 = require("../middleware/authorizeSales");
const router = (0, express_1.Router)();
router.use(auth_1.authenticateToken);
// List invoices
router.get("/", authorizeSales_1.authorizeSalesOperations, invoiceController_1.list);
// Get invoice
router.get("/:id", authorizeSales_1.authorizeSalesOperations, invoiceController_1.getById);
// Create invoice
router.post("/", authorizeSales_1.authorizeSalesOperations, invoiceController_1.create);
// Update invoice
router.put("/:id", authorizeSales_1.authorizeSalesOperations, invoiceController_1.update);
// Delete invoice: Admin and Sales Manager only
router.delete("/:id", authorizeSales_1.authorizeSalesManagement, invoiceController_1.remove);
exports.default = router;
