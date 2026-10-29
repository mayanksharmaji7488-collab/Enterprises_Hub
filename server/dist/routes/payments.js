"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const paymentController_1 = require("../controllers/paymentController");
const auth_1 = require("../middleware/auth");
const authorizeSales_1 = require("../middleware/authorizeSales");
const router = (0, express_1.Router)();
router.use(auth_1.authenticateToken);
// List payments
router.get("/", authorizeSales_1.authorizeSalesOperations, paymentController_1.list);
// Keep this route before /:id
router.get("/invoice/:invoiceId", authorizeSales_1.authorizeSalesOperations, paymentController_1.getByInvoice);
// Get payment
router.get("/:id", authorizeSales_1.authorizeSalesOperations, paymentController_1.getById);
// Create payment
router.post("/", authorizeSales_1.authorizeSalesOperations, paymentController_1.create);
// Update payment
router.put("/:id", authorizeSales_1.authorizeSalesOperations, paymentController_1.update);
// Delete payment: Admin and Sales Manager only
router.delete("/:id", authorizeSales_1.authorizeSalesManagement, paymentController_1.remove);
exports.default = router;
