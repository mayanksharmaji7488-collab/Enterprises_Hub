"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const productServiceController_1 = require("../controllers/productServiceController");
const auth_1 = require("../middleware/auth");
const authorizeSales_1 = require("../middleware/authorizeSales");
const router = (0, express_1.Router)();
router.use(auth_1.authenticateToken);
// View product/service catalogue: Admin, Sales Manager, Sales Employee
router.get("/", authorizeSales_1.authorizeSalesRead, productServiceController_1.list);
router.get("/:id", authorizeSales_1.authorizeSalesRead, productServiceController_1.getById);
// Create: Admin and Sales Manager only
router.post("/", authorizeSales_1.authorizeSalesManagement, productServiceController_1.create);
// Update: Admin and Sales Manager only
router.put("/:id", authorizeSales_1.authorizeSalesManagement, productServiceController_1.update);
// Delete: Admin and Sales Manager only
router.delete("/:id", authorizeSales_1.authorizeSalesManagement, productServiceController_1.remove);
exports.default = router;
