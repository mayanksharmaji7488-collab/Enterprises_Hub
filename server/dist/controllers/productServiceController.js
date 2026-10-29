"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.remove = exports.update = exports.create = exports.getById = exports.list = void 0;
const productServiceModel_1 = require("../models/productServiceModel");
const isValidId = (value) => {
    if (Array.isArray(value)) {
        return false;
    }
    const id = Number(value);
    return Number.isInteger(id) && id > 0;
};
const isValidItemType = (value) => {
    return value === "Product" || value === "Service";
};
const isValidStatus = (value) => {
    return value === "Active" || value === "Inactive";
};
const normalizeNullableString = (value) => {
    if (value === undefined || value === null) {
        return null;
    }
    const normalized = String(value).trim();
    return normalized === "" ? null : normalized;
};
const isValidNonNegativeNumber = (value) => {
    return (typeof value === "number" &&
        Number.isFinite(value) &&
        value >= 0);
};
const isValidTaxRate = (value) => {
    return (typeof value === "number" &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 100);
};
const buildProductServiceInput = (body) => {
    const { item_code, name, description, item_type, unit, unit_price, tax_rate, status, } = body;
    if (typeof item_code !== "string" ||
        item_code.trim() === "") {
        return null;
    }
    if (typeof name !== "string" ||
        name.trim() === "") {
        return null;
    }
    if (!isValidItemType(item_type)) {
        return null;
    }
    if (typeof unit !== "string" ||
        unit.trim() === "") {
        return null;
    }
    if (!isValidNonNegativeNumber(unit_price)) {
        return null;
    }
    if (!isValidTaxRate(tax_rate)) {
        return null;
    }
    if (!isValidStatus(status)) {
        return null;
    }
    return {
        item_code: item_code.trim(),
        name: name.trim(),
        description: normalizeNullableString(description),
        item_type,
        unit: unit.trim(),
        unit_price,
        tax_rate,
        status,
    };
};
/* =========================================================
   LIST PRODUCTS / SERVICES
   ========================================================= */
const list = async (_req, res) => {
    try {
        const result = await (0, productServiceModel_1.listProductServices)();
        return res.json({
            success: true,
            products_services: result.rows,
        });
    }
    catch (error) {
        console.error("List products/services error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch products/services.",
        });
    }
};
exports.list = list;
/* =========================================================
   GET PRODUCT / SERVICE
   ========================================================= */
const getById = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product/service ID.",
            });
        }
        const id = Number(req.params.id);
        const result = await (0, productServiceModel_1.getProductServiceById)(id);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Product/service not found.",
            });
        }
        return res.json({
            success: true,
            product_service: result.rows[0],
        });
    }
    catch (error) {
        console.error("Get product/service error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch product/service.",
        });
    }
};
exports.getById = getById;
/* =========================================================
   CREATE PRODUCT / SERVICE
   ========================================================= */
const create = async (req, res) => {
    try {
        const input = buildProductServiceInput(req.body);
        if (!input) {
            const { item_code, name, item_type, unit, unit_price, tax_rate, status, } = req.body;
            if (typeof item_code !== "string" ||
                item_code.trim() === "") {
                return res.status(400).json({
                    success: false,
                    message: "Item code is required.",
                });
            }
            if (typeof name !== "string" ||
                name.trim() === "") {
                return res.status(400).json({
                    success: false,
                    message: "Product/service name is required.",
                });
            }
            if (!isValidItemType(item_type)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product/service type.",
                });
            }
            if (typeof unit !== "string" ||
                unit.trim() === "") {
                return res.status(400).json({
                    success: false,
                    message: "Unit is required.",
                });
            }
            if (!isValidNonNegativeNumber(unit_price)) {
                return res.status(400).json({
                    success: false,
                    message: "Unit price must be a non-negative number.",
                });
            }
            if (!isValidTaxRate(tax_rate)) {
                return res.status(400).json({
                    success: false,
                    message: "Tax rate must be between 0 and 100.",
                });
            }
            if (!isValidStatus(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product/service status.",
                });
            }
        }
        const result = await (0, productServiceModel_1.createProductService)(input);
        return res.status(201).json({
            success: true,
            message: "Product/service created successfully.",
            product_service: result.rows[0],
        });
    }
    catch (error) {
        console.error("Create product/service error:", error);
        if (error?.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Item code already exists.",
            });
        }
        return res.status(500).json({
            success: false,
            message: "Failed to create product/service.",
        });
    }
};
exports.create = create;
/* =========================================================
   UPDATE PRODUCT / SERVICE
   ========================================================= */
const update = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product/service ID.",
            });
        }
        const id = Number(req.params.id);
        const input = buildProductServiceInput(req.body);
        if (!input) {
            const { item_code, name, item_type, unit, unit_price, tax_rate, status, } = req.body;
            if (typeof item_code !== "string" ||
                item_code.trim() === "") {
                return res.status(400).json({
                    success: false,
                    message: "Item code is required.",
                });
            }
            if (typeof name !== "string" ||
                name.trim() === "") {
                return res.status(400).json({
                    success: false,
                    message: "Product/service name is required.",
                });
            }
            if (!isValidItemType(item_type)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product/service type.",
                });
            }
            if (typeof unit !== "string" ||
                unit.trim() === "") {
                return res.status(400).json({
                    success: false,
                    message: "Unit is required.",
                });
            }
            if (!isValidNonNegativeNumber(unit_price)) {
                return res.status(400).json({
                    success: false,
                    message: "Unit price must be a non-negative number.",
                });
            }
            if (!isValidTaxRate(tax_rate)) {
                return res.status(400).json({
                    success: false,
                    message: "Tax rate must be between 0 and 100.",
                });
            }
            if (!isValidStatus(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product/service status.",
                });
            }
        }
        const existing = await (0, productServiceModel_1.getProductServiceById)(id);
        if (existing.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Product/service not found.",
            });
        }
        const result = await (0, productServiceModel_1.updateProductService)(id, input);
        return res.json({
            success: true,
            message: "Product/service updated successfully.",
            product_service: result.rows[0],
        });
    }
    catch (error) {
        console.error("Update product/service error:", error);
        if (error?.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Item code already exists.",
            });
        }
        return res.status(500).json({
            success: false,
            message: "Failed to update product/service.",
        });
    }
};
exports.update = update;
/* =========================================================
   DELETE PRODUCT / SERVICE
   ========================================================= */
const remove = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product/service ID.",
            });
        }
        const id = Number(req.params.id);
        const result = await (0, productServiceModel_1.deleteProductService)(id);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Product/service not found.",
            });
        }
        return res.json({
            success: true,
            message: "Product/service deleted successfully.",
        });
    }
    catch (error) {
        console.error("Delete product/service error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete product/service.",
        });
    }
};
exports.remove = remove;
