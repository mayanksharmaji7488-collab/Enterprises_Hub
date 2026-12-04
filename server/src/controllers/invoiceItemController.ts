import { Request, Response } from "express";

import {
  createInvoiceItem as createInvoiceItemModel,
  deleteInvoiceItem as deleteInvoiceItemModel,
  getInvoiceItemById,
  getInvoiceItemsByInvoiceId,
  listInvoiceItems,
  updateInvoiceItem as updateInvoiceItemModel,
} from "../models/invoiceItemModel";

import { recalculateInvoiceTotals } from "../models/invoiceModel";

import { getCustomerById } from "../models/customerModel";

import { ClientSession } from "mongoose";
import { isValidObjectId, runInTransaction, toObjectId } from "../db";
import {
  InventoryItemModel,
  InventoryMovementModel,
  InvoiceItemModel,
  InvoiceModel,
  ProductServiceModel,
} from "../schemas";

const isValidId = (value: string | string[]): value is string =>
  isValidObjectId(value);

const normalizeNullableString = (
  value: unknown
): string | null => {
  if (value === undefined || value === null) {
    return null;
  }

  const normalized = String(value).trim();

  return normalized === "" ? null : normalized;
};

type StockRecord = {
  id: string;
  current_stock: number;
};

const transactionError = (code: string, message: string) => {
  const error = new Error(message) as Error & { code: string };
  error.code = code;
  return error;
};

const getTrackedProductStock = async (
  session: ClientSession,
  productServiceId: string,
): Promise<StockRecord | null> => {
  const product = await ProductServiceModel.findById(productServiceId)
    .select("item_type")
    .session(session)
    .lean();

  if (!product) {
    throw transactionError("PRODUCT_SERVICE_NOT_FOUND", "Product/service not found.");
  }

  // Services are never inventory events, even if malformed legacy data has
  // associated one with an inventory row.
  if (product.item_type !== "Product") {
    return null;
  }

  const inventory = await InventoryItemModel.findOne({
    product_service_id: productServiceId,
  })
    .select("current_stock")
    .session(session)
    .lean();

  if (!inventory) {
    return null;
  }

  return {
    id: String(inventory._id),
    current_stock: Number(inventory.current_stock),
  };
};

const applyInvoiceStockChange = async (
  session: ClientSession,
  inventory: StockRecord,
  quantityChange: number,
  invoiceNumber: string,
  note: string,
) => {
  if (quantityChange === 0) {
    return;
  }

  const newStock = Number((inventory.current_stock + quantityChange).toFixed(2));

  if (newStock < 0) {
    throw transactionError(
      "INSUFFICIENT_STOCK",
      "Stock-out quantity cannot exceed available inventory.",
    );
  }

  const movementType = quantityChange < 0 ? "Stock Out" : "Stock In";
  const movementDate = new Date().toISOString().slice(0, 10);

  await InventoryMovementModel.create(
    [
      {
        inventory_item_id: toObjectId(inventory.id),
        supplier_id: null,
        movement_type: movementType,
        quantity_change: quantityChange,
        previous_stock: inventory.current_stock,
        new_stock: newStock,
        movement_date: movementDate,
        reference_number: invoiceNumber,
        notes: note,
      },
    ],
    { session },
  );

  await InventoryItemModel.findByIdAndUpdate(
    inventory.id,
    { current_stock: newStock },
    { session },
  );

  inventory.current_stock = newStock;
};

const handleTransactionError = (error: unknown, res: Response) => {
  const code =
    typeof error === "object" && error !== null && "code" in error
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

export const list = async (
  _req: Request,
  res: Response
) => {
  try {
    const result = await listInvoiceItems();

    return res.json({
      success: true,
      invoice_items: result.rows,
    });
  } catch (error) {
    console.error("List invoice items error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch invoice items.",
    });
  }
};

/* =========================================================
   GET INVOICE ITEM
   ========================================================= */

export const getById = async (
  req: Request,
  res: Response
) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice item ID.",
      });
    }

    const id = req.params.id;

    const result = await getInvoiceItemById(id);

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
  } catch (error) {
    console.error("Get invoice item error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch invoice item.",
    });
  }
};

/* =========================================================
   LIST ITEMS FOR ONE INVOICE
   ========================================================= */

export const listByInvoice = async (
  req: Request,
  res: Response
) => {
  try {
    if (!isValidId(req.params.invoiceId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const invoiceId = req.params.invoiceId;

    const invoiceExists = await InvoiceModel.exists({ _id: invoiceId });

    if (!invoiceExists) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    const result =
      await getInvoiceItemsByInvoiceId(invoiceId);

    return res.json({
      success: true,
      invoice_items: result.rows,
    });
  } catch (error) {
    console.error(
      "List invoice items by invoice error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to fetch invoice items.",
    });
  }
};

/* =========================================================
   CREATE INVOICE ITEM
   ========================================================= */

export const create = async (
  req: Request,
  res: Response
) => {
  try {
    const {
      invoice_id,
      product_service_id,
      item_name,
      description,
      quantity,
      unit_price,
      discount_amount,
      tax_rate,
      tax_amount,
      line_total,
    } = req.body;

    /* -----------------------------------------------------
       BASIC REQUIRED VALIDATION
       ----------------------------------------------------- */

    if (!isValidObjectId(invoice_id)) {
      return res.status(400).json({
        success: false,
        message: "Valid invoice ID is required.",
      });
    }

    if (
      typeof item_name !== "string" ||
      item_name.trim() === ""
    ) {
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

    if (
      !Number.isFinite(parsedQuantity) ||
      parsedQuantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be greater than zero.",
      });
    }

    if (
      !Number.isFinite(parsedUnitPrice) ||
      parsedUnitPrice < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Unit price cannot be negative.",
      });
    }

    if (
      !Number.isFinite(parsedDiscount) ||
      parsedDiscount < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Discount amount cannot be negative.",
      });
    }

    if (
      !Number.isFinite(parsedTaxRate) ||
      parsedTaxRate < 0 ||
      parsedTaxRate > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Tax rate must be between 0 and 100.",
      });
    }

    if (
      !Number.isFinite(parsedTaxAmount) ||
      parsedTaxAmount < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Tax amount cannot be negative.",
      });
    }

    if (
      !Number.isFinite(parsedLineTotal) ||
      parsedLineTotal < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Line total cannot be negative.",
      });
    }

    let productServiceId: string | null = null;

    if (
      product_service_id !== undefined &&
      product_service_id !== null &&
      product_service_id !== ""
    ) {
      if (!isValidObjectId(product_service_id)) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid product/service ID.",
        });
      }

      productServiceId = product_service_id.trim();
    }

    try {
      const createdItem = await runInTransaction(async (session) => {
        const invoice = await InvoiceModel.findById(invoice_id)
          .select("invoice_number")
          .session(session)
          .lean();

        if (!invoice) {
          throw transactionError("INVOICE_NOT_FOUND", "Invoice not found.");
        }

        const inventoryRecord = productServiceId
          ? await getTrackedProductStock(session, productServiceId)
          : null;

        if (inventoryRecord && inventoryRecord.current_stock < parsedQuantity) {
          throw transactionError(
            "INSUFFICIENT_STOCK",
            "Stock-out quantity cannot exceed available inventory.",
          );
        }

        const result = await createInvoiceItemModel(
          {
            invoice_id: invoice_id.trim(),
            product_service_id: productServiceId,
            item_name: item_name.trim(),
            description: normalizeNullableString(description),
            quantity: parsedQuantity,
            unit_price: parsedUnitPrice,
            discount_amount: parsedDiscount,
            tax_rate: parsedTaxRate,
            tax_amount: parsedTaxAmount,
            line_total: parsedLineTotal,
          },
          session,
        );

        await recalculateInvoiceTotals(invoice_id.trim(), session);

        if (inventoryRecord) {
          await applyInvoiceStockChange(
            session,
            inventoryRecord,
            -parsedQuantity,
            invoice.invoice_number,
            `Billed on Invoice ${invoice.invoice_number} (${item_name.trim()})`,
          );
        }

        return result.rows[0];
      });

      return res.status(201).json({
        success: true,
        message: "Invoice item created successfully.",
        invoice_item: createdItem,
      });
    } catch (error) {
      const handled = handleTransactionError(error, res);

      if (handled) {
        return handled;
      }

      throw error;
    }
  } catch (error: any) {
    console.error(
      "Create invoice item error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to create invoice item.",
    });
  }
};

/* =========================================================
   UPDATE INVOICE ITEM
   ========================================================= */

export const update = async (
  req: Request,
  res: Response
) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice item ID.",
      });
    }

    const id = req.params.id;

    const {
      invoice_id,
      product_service_id,
      item_name,
      description,
      quantity,
      unit_price,
      discount_amount,
      tax_rate,
      tax_amount,
      line_total,
    } = req.body;

    if (!isValidObjectId(invoice_id)) {
      return res.status(400).json({
        success: false,
        message: "Valid invoice ID is required.",
      });
    }

    if (
      typeof item_name !== "string" ||
      item_name.trim() === ""
    ) {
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

    if (
      !Number.isFinite(parsedQuantity) ||
      parsedQuantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be greater than zero.",
      });
    }

    if (
      !Number.isFinite(parsedUnitPrice) ||
      parsedUnitPrice < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Unit price cannot be negative.",
      });
    }

    if (
      !Number.isFinite(parsedDiscount) ||
      parsedDiscount < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Discount amount cannot be negative.",
      });
    }

    if (
      !Number.isFinite(parsedTaxRate) ||
      parsedTaxRate < 0 ||
      parsedTaxRate > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Tax rate must be between 0 and 100.",
      });
    }

    if (
      !Number.isFinite(parsedTaxAmount) ||
      parsedTaxAmount < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Tax amount cannot be negative.",
      });
    }

    if (
      !Number.isFinite(parsedLineTotal) ||
      parsedLineTotal < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Line total cannot be negative.",
      });
    }

    let productServiceId: string | null = null;

    if (
      product_service_id !== undefined &&
      product_service_id !== null &&
      product_service_id !== ""
    ) {
      if (!isValidObjectId(product_service_id)) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid product/service ID.",
        });
      }

      productServiceId = product_service_id.trim();
    }

    try {
      const updatedItem = await runInTransaction(async (session) => {
        const existing = await InvoiceItemModel.findById(id)
          .select("invoice_id product_service_id quantity item_name")
          .session(session)
          .lean();

        if (!existing) {
          throw transactionError("INVOICE_ITEM_NOT_FOUND", "Invoice item not found.");
        }

        const originalInvoiceId = String(existing.invoice_id);
        const targetInvoiceId = invoice_id.trim();
        const invoiceIds = [...new Set([originalInvoiceId, targetInvoiceId])];

        const invoiceDocs = await InvoiceModel.find({ _id: { $in: invoiceIds } })
          .select("invoice_number")
          .session(session)
          .lean();
        const invoices = new Map(
          invoiceDocs.map((inv) => [String(inv._id), inv]),
        );
        const originalInvoice = invoices.get(originalInvoiceId);
        const targetInvoice = invoices.get(targetInvoiceId);

        if (!originalInvoice || !targetInvoice) {
          throw transactionError("INVOICE_NOT_FOUND", "Invoice not found.");
        }

        const existingProductServiceId = existing.product_service_id
          ? String(existing.product_service_id)
          : null;

        const oldInventory = existingProductServiceId
          ? await getTrackedProductStock(session, existingProductServiceId)
          : null;
        const newInventory =
          productServiceId && productServiceId === existingProductServiceId
            ? oldInventory
            : productServiceId
              ? await getTrackedProductStock(session, productServiceId)
              : null;

        const result = await updateInvoiceItemModel(
          id,
          {
            invoice_id: targetInvoiceId,
            product_service_id: productServiceId,
            item_name: item_name.trim(),
            description: normalizeNullableString(description),
            quantity: parsedQuantity,
            unit_price: parsedUnitPrice,
            discount_amount: parsedDiscount,
            tax_rate: parsedTaxRate,
            tax_amount: parsedTaxAmount,
            line_total: parsedLineTotal,
          },
          session,
        );

        if (oldInventory) {
          await applyInvoiceStockChange(
            session,
            oldInventory,
            Number(existing.quantity),
            originalInvoice.invoice_number,
            `Restocked from updated Invoice ${originalInvoice.invoice_number} item (${existing.item_name})`,
          );
        }

        if (newInventory) {
          await applyInvoiceStockChange(
            session,
            newInventory,
            -parsedQuantity,
            targetInvoice.invoice_number,
            `Billed on updated Invoice ${targetInvoice.invoice_number} (${item_name.trim()})`,
          );
        }

        await recalculateInvoiceTotals(originalInvoiceId, session);

        if (targetInvoiceId !== originalInvoiceId) {
          await recalculateInvoiceTotals(targetInvoiceId, session);
        }

        return result.rows[0];
      });

      return res.json({
        success: true,
        message: "Invoice item updated successfully.",
        invoice_item: updatedItem,
      });
    } catch (error) {
      const handled = handleTransactionError(error, res);

      if (handled) {
        return handled;
      }

      throw error;
    }
  } catch (error) {
    console.error(
      "Update invoice item error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to update invoice item.",
    });
  }
};

/* =========================================================
   DELETE INVOICE ITEM
   ========================================================= */

export const remove = async (
  req: Request,
  res: Response
) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice item ID.",
      });
    }

    const id = req.params.id;

    try {
      await runInTransaction(async (session) => {
        const existingItem = await InvoiceItemModel.findById(id)
          .select("invoice_id product_service_id quantity item_name")
          .session(session)
          .lean();

        if (!existingItem) {
          throw transactionError("INVOICE_ITEM_NOT_FOUND", "Invoice item not found.");
        }

        const invoiceId = String(existingItem.invoice_id);
        const invoice = await InvoiceModel.findById(invoiceId)
          .select("invoice_number")
          .session(session)
          .lean();

        if (!invoice) {
          throw transactionError("INVOICE_NOT_FOUND", "Invoice not found.");
        }

        const inventoryRecord = existingItem.product_service_id
          ? await getTrackedProductStock(
              session,
              String(existingItem.product_service_id),
            )
          : null;
        const result = await deleteInvoiceItemModel(id, session);

        if (result.rows.length === 0) {
          throw transactionError("INVOICE_ITEM_NOT_FOUND", "Invoice item not found.");
        }

        if (inventoryRecord) {
          await applyInvoiceStockChange(
            session,
            inventoryRecord,
            Number(existingItem.quantity),
            invoice.invoice_number,
            `Restocked from deleted Invoice ${invoice.invoice_number} item (${existingItem.item_name})`,
          );
        }

        await recalculateInvoiceTotals(invoiceId, session);
      });

      return res.json({
        success: true,
        message: "Invoice item deleted successfully.",
      });
    } catch (error) {
      const handled = handleTransactionError(error, res);

      if (handled) {
        return handled;
      }

      throw error;
    }
  } catch (error) {
    console.error(
      "Delete invoice item error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to delete invoice item.",
    });
  }
};
