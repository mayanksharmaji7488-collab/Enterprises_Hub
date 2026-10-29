"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.remove = exports.update = exports.create = exports.listByInvoice = exports.getById = exports.list = void 0;
const invoiceItemModel_1 = require("../models/invoiceItemModel");
const invoiceModel_1 = require("../models/invoiceModel");
const db_1 = __importDefault(require("../db"));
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
const transactionError = (code, message) => {
    const error = new Error(message);
    error.code = code;
    return error;
};
const getTrackedProductStock = async (client, productServiceId) => {
    const productResult = await client.query(`SELECT id, item_type
     FROM products_services
     WHERE id = $1`, [productServiceId]);
    const product = productResult.rows[0];
    if (!product) {
        throw transactionError("PRODUCT_SERVICE_NOT_FOUND", "Product/service not found.");
    }
    // Services are never inventory events, even if malformed legacy data has
    // associated one with an inventory row.
    if (product.item_type !== "Product") {
        return null;
    }
    const inventoryResult = await client.query(`SELECT id, current_stock
     FROM inventory_items
     WHERE product_service_id = $1
     FOR UPDATE`, [productServiceId]);
    if (!inventoryResult.rows[0]) {
        return null;
    }
    return {
        id: inventoryResult.rows[0].id,
        current_stock: Number(inventoryResult.rows[0].current_stock),
    };
};
const applyInvoiceStockChange = async (client, inventory, quantityChange, invoiceNumber, note) => {
    if (quantityChange === 0) {
        return;
    }
    const newStock = Number((inventory.current_stock + quantityChange).toFixed(2));
    if (newStock < 0) {
        throw transactionError("INSUFFICIENT_STOCK", "Stock-out quantity cannot exceed available inventory.");
    }
    const movementType = quantityChange < 0 ? "Stock Out" : "Stock In";
    await client.query(`INSERT INTO inventory_movements (
       inventory_item_id,
       supplier_id,
       movement_type,
       quantity_change,
       previous_stock,
       new_stock,
       movement_date,
       reference_number,
       notes
     ) VALUES ($1, NULL, $2, $3, $4, $5, CURRENT_DATE, $6, $7)`, [
        inventory.id,
        movementType,
        quantityChange,
        inventory.current_stock,
        newStock,
        invoiceNumber,
        note,
    ]);
    await client.query(`UPDATE inventory_items
     SET current_stock = $1, updated_at = CURRENT_TIMESTAMP
     WHERE id = $2`, [newStock, inventory.id]);
    inventory.current_stock = newStock;
};
const handleTransactionError = (error, res) => {
    const code = typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "";
    if (code === "INVOICE_NOT_FOUND") {
        return res.status(404).json({ success: false, message: "Invoice not found." });
    }
    if (code === "INVOICE_ITEM_NOT_FOUND") {
        return res.status(404).json({ success: false, message: "Invoice item not found." });
    }
    if (code === "PRODUCT_SERVICE_NOT_FOUND") {
        return res.status(404).json({ success: false, message: "Product/service not found." });
    }
    if (code === "INSUFFICIENT_STOCK") {
        return res.status(400).json({
            success: false,
            message: "Insufficient inventory stock for this invoice item.",
        });
    }
    return null;
};
/* =========================================================
   LIST ALL INVOICE ITEMS
   ========================================================= */
const list = async (_req, res) => {
    try {
        const result = await (0, invoiceItemModel_1.listInvoiceItems)();
        return res.json({
            success: true,
            invoice_items: result.rows,
        });
    }
    catch (error) {
        console.error("List invoice items error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch invoice items.",
        });
    }
};
exports.list = list;
/* =========================================================
   GET INVOICE ITEM
   ========================================================= */
const getById = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice item ID.",
            });
        }
        const id = Number(req.params.id);
        const result = await (0, invoiceItemModel_1.getInvoiceItemById)(id);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Invoice item not found.",
            });
        }
        return res.json({
            success: true,
            invoice_item: result.rows[0],
        });
    }
    catch (error) {
        console.error("Get invoice item error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch invoice item.",
        });
    }
};
exports.getById = getById;
/* =========================================================
   LIST ITEMS FOR ONE INVOICE
   ========================================================= */
const listByInvoice = async (req, res) => {
    try {
        if (!isValidId(req.params.invoiceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID.",
            });
        }
        const invoiceId = Number(req.params.invoiceId);
        const invoiceResult = await db_1.default.query(`SELECT id
       FROM invoices
       WHERE id = $1`, [invoiceId]);
        if (invoiceResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Invoice not found.",
            });
        }
        const result = await (0, invoiceItemModel_1.getInvoiceItemsByInvoiceId)(invoiceId);
        return res.json({
            success: true,
            invoice_items: result.rows,
        });
    }
    catch (error) {
        console.error("List invoice items by invoice error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch invoice items.",
        });
    }
};
exports.listByInvoice = listByInvoice;
/* =========================================================
   CREATE INVOICE ITEM
   ========================================================= */
const create = async (req, res) => {
    try {
        const { invoice_id, product_service_id, item_name, description, quantity, unit_price, discount_amount, tax_rate, tax_amount, line_total, } = req.body;
        /* -----------------------------------------------------
           BASIC REQUIRED VALIDATION
           ----------------------------------------------------- */
        if (!Number.isInteger(Number(invoice_id)) ||
            Number(invoice_id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid invoice ID is required.",
            });
        }
        if (typeof item_name !== "string" ||
            item_name.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Item name is required.",
            });
        }
        const parsedQuantity = Number(quantity);
        const parsedUnitPrice = Number(unit_price);
        const parsedDiscount = Number(discount_amount ?? 0);
        const parsedTaxRate = Number(tax_rate ?? 0);
        const parsedTaxAmount = Number(tax_amount ?? 0);
        const parsedLineTotal = Number(line_total ?? 0);
        if (!Number.isFinite(parsedQuantity) ||
            parsedQuantity <= 0) {
            return res.status(400).json({
                success: false,
                message: "Quantity must be greater than zero.",
            });
        }
        if (!Number.isFinite(parsedUnitPrice) ||
            parsedUnitPrice < 0) {
            return res.status(400).json({
                success: false,
                message: "Unit price cannot be negative.",
            });
        }
        if (!Number.isFinite(parsedDiscount) ||
            parsedDiscount < 0) {
            return res.status(400).json({
                success: false,
                message: "Discount amount cannot be negative.",
            });
        }
        if (!Number.isFinite(parsedTaxRate) ||
            parsedTaxRate < 0 ||
            parsedTaxRate > 100) {
            return res.status(400).json({
                success: false,
                message: "Tax rate must be between 0 and 100.",
            });
        }
        if (!Number.isFinite(parsedTaxAmount) ||
            parsedTaxAmount < 0) {
            return res.status(400).json({
                success: false,
                message: "Tax amount cannot be negative.",
            });
        }
        if (!Number.isFinite(parsedLineTotal) ||
            parsedLineTotal < 0) {
            return res.status(400).json({
                success: false,
                message: "Line total cannot be negative.",
            });
        }
        let productServiceId = null;
        if (product_service_id !== undefined &&
            product_service_id !== null &&
            product_service_id !== "") {
            productServiceId = Number(product_service_id);
            if (!Number.isInteger(productServiceId) ||
                productServiceId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product/service ID.",
                });
            }
        }
        const client = await db_1.default.connect();
        try {
            await client.query("BEGIN");
            const invoiceResult = await client.query(`SELECT id, invoice_number
         FROM invoices
         WHERE id = $1
         FOR UPDATE`, [Number(invoice_id)]);
            const invoice = invoiceResult.rows[0];
            if (!invoice) {
                throw transactionError("INVOICE_NOT_FOUND", "Invoice not found.");
            }
            const inventoryRecord = productServiceId
                ? await getTrackedProductStock(client, productServiceId)
                : null;
            if (inventoryRecord && inventoryRecord.current_stock < parsedQuantity) {
                throw transactionError("INSUFFICIENT_STOCK", "Stock-out quantity cannot exceed available inventory.");
            }
            const result = await (0, invoiceItemModel_1.createInvoiceItem)({
                invoice_id: Number(invoice_id),
                product_service_id: productServiceId,
                item_name: item_name.trim(),
                description: normalizeNullableString(description),
                quantity: parsedQuantity,
                unit_price: parsedUnitPrice,
                discount_amount: parsedDiscount,
                tax_rate: parsedTaxRate,
                tax_amount: parsedTaxAmount,
                line_total: parsedLineTotal,
            }, client);
            await (0, invoiceModel_1.recalculateInvoiceTotals)(Number(invoice_id), client);
            if (inventoryRecord) {
                await applyInvoiceStockChange(client, inventoryRecord, -parsedQuantity, invoice.invoice_number, `Billed on Invoice ${invoice.invoice_number} (${item_name.trim()})`);
            }
            await client.query("COMMIT");
            return res.status(201).json({
                success: true,
                message: "Invoice item created successfully.",
                invoice_item: result.rows[0],
            });
        }
        catch (error) {
            await client.query("ROLLBACK");
            const handled = handleTransactionError(error, res);
            if (handled) {
                return handled;
            }
            throw error;
        }
        finally {
            client.release();
        }
    }
    catch (error) {
        console.error("Create invoice item error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create invoice item.",
        });
    }
};
exports.create = create;
/* =========================================================
   UPDATE INVOICE ITEM
   ========================================================= */
const update = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice item ID.",
            });
        }
        const id = Number(req.params.id);
        const { invoice_id, product_service_id, item_name, description, quantity, unit_price, discount_amount, tax_rate, tax_amount, line_total, } = req.body;
        if (!Number.isInteger(Number(invoice_id)) ||
            Number(invoice_id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid invoice ID is required.",
            });
        }
        if (typeof item_name !== "string" ||
            item_name.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Item name is required.",
            });
        }
        const parsedQuantity = Number(quantity);
        const parsedUnitPrice = Number(unit_price);
        const parsedDiscount = Number(discount_amount ?? 0);
        const parsedTaxRate = Number(tax_rate ?? 0);
        const parsedTaxAmount = Number(tax_amount ?? 0);
        const parsedLineTotal = Number(line_total ?? 0);
        if (!Number.isFinite(parsedQuantity) ||
            parsedQuantity <= 0) {
            return res.status(400).json({
                success: false,
                message: "Quantity must be greater than zero.",
            });
        }
        if (!Number.isFinite(parsedUnitPrice) ||
            parsedUnitPrice < 0) {
            return res.status(400).json({
                success: false,
                message: "Unit price cannot be negative.",
            });
        }
        if (!Number.isFinite(parsedDiscount) ||
            parsedDiscount < 0) {
            return res.status(400).json({
                success: false,
                message: "Discount amount cannot be negative.",
            });
        }
        if (!Number.isFinite(parsedTaxRate) ||
            parsedTaxRate < 0 ||
            parsedTaxRate > 100) {
            return res.status(400).json({
                success: false,
                message: "Tax rate must be between 0 and 100.",
            });
        }
        if (!Number.isFinite(parsedTaxAmount) ||
            parsedTaxAmount < 0) {
            return res.status(400).json({
                success: false,
                message: "Tax amount cannot be negative.",
            });
        }
        if (!Number.isFinite(parsedLineTotal) ||
            parsedLineTotal < 0) {
            return res.status(400).json({
                success: false,
                message: "Line total cannot be negative.",
            });
        }
        let productServiceId = null;
        if (product_service_id !== undefined &&
            product_service_id !== null &&
            product_service_id !== "") {
            productServiceId = Number(product_service_id);
            if (!Number.isInteger(productServiceId) ||
                productServiceId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product/service ID.",
                });
            }
        }
        const client = await db_1.default.connect();
        try {
            await client.query("BEGIN");
            const existingResult = await client.query(`SELECT invoice_id, product_service_id, quantity, item_name
         FROM invoice_items
         WHERE id = $1
         FOR UPDATE`, [id]);
            const existing = existingResult.rows[0];
            if (!existing) {
                throw transactionError("INVOICE_ITEM_NOT_FOUND", "Invoice item not found.");
            }
            const originalInvoiceId = Number(existing.invoice_id);
            const targetInvoiceId = Number(invoice_id);
            const invoiceIds = [...new Set([originalInvoiceId, targetInvoiceId])].sort((first, second) => first - second);
            const invoiceResult = await client.query(`SELECT id, invoice_number
         FROM invoices
         WHERE id = ANY($1::int[])
         ORDER BY id
         FOR UPDATE`, [invoiceIds]);
            const invoices = new Map(invoiceResult.rows.map((invoice) => [Number(invoice.id), invoice]));
            const originalInvoice = invoices.get(originalInvoiceId);
            const targetInvoice = invoices.get(targetInvoiceId);
            if (!originalInvoice || !targetInvoice) {
                throw transactionError("INVOICE_NOT_FOUND", "Invoice not found.");
            }
            const oldInventory = existing.product_service_id
                ? await getTrackedProductStock(client, Number(existing.product_service_id))
                : null;
            const newInventory = productServiceId && productServiceId === Number(existing.product_service_id)
                ? oldInventory
                : productServiceId
                    ? await getTrackedProductStock(client, productServiceId)
                    : null;
            const result = await (0, invoiceItemModel_1.updateInvoiceItem)(id, {
                invoice_id: Number(invoice_id),
                product_service_id: productServiceId,
                item_name: item_name.trim(),
                description: normalizeNullableString(description),
                quantity: parsedQuantity,
                unit_price: parsedUnitPrice,
                discount_amount: parsedDiscount,
                tax_rate: parsedTaxRate,
                tax_amount: parsedTaxAmount,
                line_total: parsedLineTotal,
            }, client);
            if (oldInventory) {
                await applyInvoiceStockChange(client, oldInventory, Number(existing.quantity), originalInvoice.invoice_number, `Restocked from updated Invoice ${originalInvoice.invoice_number} item (${existing.item_name})`);
            }
            if (newInventory) {
                await applyInvoiceStockChange(client, newInventory, -parsedQuantity, targetInvoice.invoice_number, `Billed on updated Invoice ${targetInvoice.invoice_number} (${item_name.trim()})`);
            }
            await (0, invoiceModel_1.recalculateInvoiceTotals)(originalInvoiceId, client);
            if (targetInvoiceId !== originalInvoiceId) {
                await (0, invoiceModel_1.recalculateInvoiceTotals)(targetInvoiceId, client);
            }
            await client.query("COMMIT");
            return res.json({
                success: true,
                message: "Invoice item updated successfully.",
                invoice_item: result.rows[0],
            });
        }
        catch (error) {
            await client.query("ROLLBACK");
            const handled = handleTransactionError(error, res);
            if (handled) {
                return handled;
            }
            throw error;
        }
        finally {
            client.release();
        }
    }
    catch (error) {
        console.error("Update invoice item error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update invoice item.",
        });
    }
};
exports.update = update;
/* =========================================================
   DELETE INVOICE ITEM
   ========================================================= */
const remove = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice item ID.",
            });
        }
        const id = Number(req.params.id);
        const client = await db_1.default.connect();
        try {
            await client.query("BEGIN");
            const existingResult = await client.query(`SELECT invoice_id, product_service_id, quantity, item_name
         FROM invoice_items
         WHERE id = $1
         FOR UPDATE`, [id]);
            const existingItem = existingResult.rows[0];
            if (!existingItem) {
                throw transactionError("INVOICE_ITEM_NOT_FOUND", "Invoice item not found.");
            }
            const invoiceId = Number(existingItem.invoice_id);
            const invoiceResult = await client.query(`SELECT invoice_number
         FROM invoices
         WHERE id = $1
         FOR UPDATE`, [invoiceId]);
            const invoice = invoiceResult.rows[0];
            if (!invoice) {
                throw transactionError("INVOICE_NOT_FOUND", "Invoice not found.");
            }
            const inventoryRecord = existingItem.product_service_id
                ? await getTrackedProductStock(client, Number(existingItem.product_service_id))
                : null;
            const result = await (0, invoiceItemModel_1.deleteInvoiceItem)(id, client);
            if (result.rows.length === 0) {
                throw transactionError("INVOICE_ITEM_NOT_FOUND", "Invoice item not found.");
            }
            if (inventoryRecord) {
                await applyInvoiceStockChange(client, inventoryRecord, Number(existingItem.quantity), invoice.invoice_number, `Restocked from deleted Invoice ${invoice.invoice_number} item (${existingItem.item_name})`);
            }
            await (0, invoiceModel_1.recalculateInvoiceTotals)(invoiceId, client);
            await client.query("COMMIT");
            return res.json({
                success: true,
                message: "Invoice item deleted successfully.",
            });
        }
        catch (error) {
            await client.query("ROLLBACK");
            const handled = handleTransactionError(error, res);
            if (handled) {
                return handled;
            }
            throw error;
        }
        finally {
            client.release();
        }
    }
    catch (error) {
        console.error("Delete invoice item error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete invoice item.",
        });
    }
};
exports.remove = remove;
