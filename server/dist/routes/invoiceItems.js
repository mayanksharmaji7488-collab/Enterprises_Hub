"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const invoiceItemController_1 = require("../controllers/invoiceItemController");
const auth_1 = require("../middleware/auth");
const authorizeSales_1 = require("../middleware/authorizeSales");
const router = (0, express_1.Router)();
router.use(auth_1.authenticateToken);
// List all invoice items
router.get("/", authorizeSales_1.authorizeSalesOperations, invoiceItemController_1.list);
// List items for a specific invoice
router.get("/invoice/:invoiceId", authorizeSales_1.authorizeSalesOperations, invoiceItemController_1.listByInvoice);
// Get an invoice item
router.get("/:id", authorizeSales_1.authorizeSalesOperations, invoiceItemController_1.getById);
// Create an invoice item
router.post("/", authorizeSales_1.authorizeSalesOperations, invoiceItemController_1.create);
// Update an invoice item
router.put("/:id", authorizeSales_1.authorizeSalesOperations, invoiceItemController_1.update);
// Delete an invoice item: Admin and Sales Manager only
router.delete("/:id", authorizeSales_1.authorizeSalesManagement, invoiceItemController_1.remove);
exports.default = router;
