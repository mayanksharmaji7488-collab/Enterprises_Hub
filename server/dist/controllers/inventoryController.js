"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMovement = exports.listMovements = exports.removeSupplier = exports.updateSupplierRecord = exports.createSupplierRecord = exports.getSupplier = exports.listSupplierRecords = exports.removeItem = exports.getItem = exports.updateItem = exports.createItem = exports.listProducts = exports.listItems = void 0;
const inventoryModel_1 = require("../models/inventoryModel");
const isValidId = (value) => {
    if (Array.isArray(value)) {
        return false;
    }
    const id = Number(value);
    return Number.isInteger(id) && id > 0;
};
const normalizeNullableString = (value) => {
    if (value === undefined || value === null) {
        return null;
    }
    const normalized = String(value).trim();
    return normalized === "" ? null : normalized;
};
const isValidDate = (value) => {
    return (typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(`${value}T00:00:00Z`)));
};
const isSupplierStatus = (value) => {
    return value === "Active" || value === "Inactive";
};
const isMovementType = (value) => {
    return (value === "Stock In" ||
        value === "Stock Out" ||
        value === "Adjustment");
};
const getSupplierInput = (body) => {
    const supplierCode = String(body.supplier_code || "").trim();
    const name = String(body.name || "").trim();
    if (!supplierCode) {
        return { message: "Supplier code is required." };
    }
    if (!name) {
        return { message: "Supplier name is required." };
    }
    if (!isSupplierStatus(body.status)) {
        return { message: "Supplier status must be Active or Inactive." };
    }
    return {
        input: {
            supplier_code: supplierCode,
            name,
            email: normalizeNullableString(body.email),
            phone: normalizeNullableString(body.phone),
            address: normalizeNullableString(body.address),
            status: body.status,
        },
    };
};
const getInventoryItemInput = (body) => {
    const productServiceId = Number(body.product_service_id);
    const reorderLevel = Number(body.reorder_level ?? 0);
    if (!Number.isInteger(productServiceId) || productServiceId <= 0) {
        return { message: "A valid product is required." };
    }
    if (!Number.isFinite(reorderLevel) || reorderLevel < 0) {
        return { message: "Reorder level must be a non-negative number." };
    }
    return {
        input: {
            product_service_id: productServiceId,
            reorder_level: reorderLevel,
        },
    };
};
const getMovementInput = (body) => {
    const inventoryItemId = Number(body.inventory_item_id);
    const supplierValue = body.supplier_id;
    const supplierId = supplierValue === undefined ||
        supplierValue === null ||
        supplierValue === ""
        ? null
        : Number(supplierValue);
    const quantityChange = Number(body.quantity_change);
    if (!Number.isInteger(inventoryItemId) || inventoryItemId <= 0) {
        return { message: "A valid inventory item is required." };
    }
    if (supplierId !== null &&
        (!Number.isInteger(supplierId) || supplierId <= 0)) {
        return { message: "Supplier ID must be a positive integer." };
    }
    if (!isMovementType(body.movement_type)) {
        return { message: "Invalid stock movement type." };
    }
    if (!Number.isFinite(quantityChange) || quantityChange === 0) {
        return { message: "Stock quantity change cannot be zero." };
    }
    if ((body.movement_type === "Stock In" && quantityChange < 0) ||
        (body.movement_type === "Stock Out" && quantityChange > 0)) {
        return {
            message: "Stock In must be positive and Stock Out must be negative.",
        };
    }
    if (!isValidDate(body.movement_date)) {
        return { message: "Movement date must use YYYY-MM-DD format." };
    }
    return {
        input: {
            inventory_item_id: inventoryItemId,
            supplier_id: supplierId,
            movement_type: body.movement_type,
            quantity_change: quantityChange,
            movement_date: body.movement_date,
            reference_number: normalizeNullableString(body.reference_number),
            notes: normalizeNullableString(body.notes),
        },
    };
};
const handleDatabaseError = (error, res) => {
    if (error?.code === "23505") {
        return res.status(409).json({
            success: false,
            message: "This record already exists or uses a duplicate code.",
        });
    }
    if (error?.code === "23503") {
        return res.status(400).json({
            success: false,
            message: "This record is still referenced by inventory data.",
        });
    }
    if (error?.code === "INVENTORY_ITEM_NOT_FOUND") {
        return res.status(404).json({
            success: false,
            message: "Inventory item not found.",
        });
    }
    if (error?.code === "SUPPLIER_NOT_FOUND") {
        return res.status(404).json({
            success: false,
            message: "Supplier not found.",
        });
    }
    if (error?.code === "INSUFFICIENT_STOCK") {
        return res.status(400).json({
            success: false,
            message: "Stock-out quantity cannot exceed available stock.",
        });
    }
    console.error("Inventory database error:", error);
    return res.status(500).json({
        success: false,
        message: "Inventory request failed.",
    });
};
const listItems = async (_req, res) => {
    try {
        const [items, summary] = await Promise.all([
            (0, inventoryModel_1.listInventoryItems)(),
            (0, inventoryModel_1.getInventorySummary)(),
        ]);
        return res.json({
            success: true,
            inventory_items: items.rows,
            summary: summary.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.listItems = listItems;
const listProducts = async (_req, res) => {
    try {
        const result = await (0, inventoryModel_1.listAvailableInventoryProducts)();
        return res.json({ success: true, products: result.rows });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.listProducts = listProducts;
const createItem = async (req, res) => {
    const { input, message } = getInventoryItemInput(req.body);
    if (!input) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const result = await (0, inventoryModel_1.createInventoryItem)(input);
        if (result.rows.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Only an existing product can be tracked in inventory.",
            });
        }
        const item = await (0, inventoryModel_1.getInventoryItemById)(result.rows[0].id);
        return res.status(201).json({
            success: true,
            message: "Product added to inventory successfully.",
            inventory_item: item.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.createItem = createItem;
const updateItem = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid inventory item ID.",
        });
    }
    const reorderLevel = Number(req.body.reorder_level);
    if (!Number.isFinite(reorderLevel) || reorderLevel < 0) {
        return res.status(400).json({
            success: false,
            message: "Reorder level must be a non-negative number.",
        });
    }
    try {
        const result = await (0, inventoryModel_1.updateInventoryItem)(Number(req.params.id), reorderLevel);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Inventory item not found.",
            });
        }
        const item = await (0, inventoryModel_1.getInventoryItemById)(result.rows[0].id);
        return res.json({
            success: true,
            message: "Inventory item updated successfully.",
            inventory_item: item.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.updateItem = updateItem;
const getItem = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid inventory item ID.",
        });
    }
    try {
        const result = await (0, inventoryModel_1.getInventoryItemById)(Number(req.params.id));
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Inventory item not found.",
            });
        }
        return res.json({
            success: true,
            inventory_item: result.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getItem = getItem;
const removeItem = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid inventory item ID.",
        });
    }
    try {
        const result = await (0, inventoryModel_1.deleteInventoryItem)(Number(req.params.id));
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Inventory item not found.",
            });
        }
        return res.json({
            success: true,
            message: "Product removed from inventory successfully.",
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.removeItem = removeItem;
const listSupplierRecords = async (_req, res) => {
    try {
        const result = await (0, inventoryModel_1.listSuppliers)();
        return res.json({ success: true, suppliers: result.rows });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.listSupplierRecords = listSupplierRecords;
const getSupplier = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid supplier ID.",
        });
    }
    try {
        const result = await (0, inventoryModel_1.getSupplierById)(Number(req.params.id));
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Supplier not found.",
            });
        }
        return res.json({
            success: true,
            supplier: result.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getSupplier = getSupplier;
const createSupplierRecord = async (req, res) => {
    const { input, message } = getSupplierInput(req.body);
    if (!input) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const result = await (0, inventoryModel_1.createSupplier)(input);
        return res.status(201).json({
            success: true,
            message: "Supplier created successfully.",
            supplier: result.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.createSupplierRecord = createSupplierRecord;
const updateSupplierRecord = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid supplier ID.",
        });
    }
    const { input, message } = getSupplierInput(req.body);
    if (!input) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const existing = await (0, inventoryModel_1.getSupplierById)(Number(req.params.id));
        if (existing.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Supplier not found.",
            });
        }
        const result = await (0, inventoryModel_1.updateSupplier)(Number(req.params.id), input);
        return res.json({
            success: true,
            message: "Supplier updated successfully.",
            supplier: result.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.updateSupplierRecord = updateSupplierRecord;
const removeSupplier = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid supplier ID.",
        });
    }
    try {
        const result = await (0, inventoryModel_1.deleteSupplier)(Number(req.params.id));
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Supplier not found.",
            });
        }
        return res.json({
            success: true,
            message: "Supplier deleted successfully.",
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.removeSupplier = removeSupplier;
const listMovements = async (_req, res) => {
    try {
        const result = await (0, inventoryModel_1.listInventoryMovements)();
        return res.json({ success: true, movements: result.rows });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.listMovements = listMovements;
const createMovement = async (req, res) => {
    const { input, message } = getMovementInput(req.body);
    if (!input) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const result = await (0, inventoryModel_1.createStockMovement)(input);
        return res.status(201).json({
            success: true,
            message: "Stock movement recorded successfully.",
            movement_id: result.rows[0].id,
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.createMovement = createMovement;
