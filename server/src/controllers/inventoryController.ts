import { Request, Response } from "express";
import { isDuplicateKeyError, isValidObjectId } from "../db";

import {
  createInventoryItem,
  createStockMovement,
  createSupplier,
  deleteInventoryItem,
  deleteSupplier,
  getInventoryItemById,
  getInventorySummary,
  getSupplierById,
  InventoryItemInput,
  listAvailableInventoryProducts,
  listInventoryItems,
  listInventoryMovements,
  listSuppliers,
  MovementType,
  StockMovementInput,
  SupplierInput,
  SupplierStatus,
  updateInventoryItem,
  updateSupplier,
} from "../models/inventoryModel";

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

const isValidDate = (value: unknown): value is string => {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  );
};

const isSupplierStatus = (
  value: unknown
): value is SupplierStatus => {
  return value === "Active" || value === "Inactive";
};

const isMovementType = (
  value: unknown
): value is MovementType => {
  return (
    value === "Stock In" ||
    value === "Stock Out" ||
    value === "Adjustment"
  );
};

const getSupplierInput = (
  body: Record<string, unknown>
): { input?: SupplierInput; message?: string } => {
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

const getInventoryItemInput = (
  body: Record<string, unknown>
): { input?: InventoryItemInput; message?: string } => {
  const productServiceId =
    typeof body.product_service_id === "string"
      ? body.product_service_id.trim()
      : "";
  const reorderLevel = Number(body.reorder_level ?? 0);

  if (!isValidObjectId(productServiceId)) {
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

const getMovementInput = (
  body: Record<string, unknown>
): { input?: StockMovementInput; message?: string } => {
  const inventoryItemId =
    typeof body.inventory_item_id === "string"
      ? body.inventory_item_id.trim()
      : "";
  const supplierValue = body.supplier_id;
  const supplierId =
    supplierValue === undefined ||
    supplierValue === null ||
    supplierValue === ""
      ? null
      : typeof supplierValue === "string"
        ? supplierValue.trim()
        : "";
  const quantityChange = Number(body.quantity_change);

  if (!isValidObjectId(inventoryItemId)) {
    return { message: "A valid inventory item is required." };
  }

  if (supplierId !== null && !isValidObjectId(supplierId)) {
    return { message: "Supplier ID must be a valid ID." };
  }

  if (!isMovementType(body.movement_type)) {
    return { message: "Invalid stock movement type." };
  }

  if (!Number.isFinite(quantityChange) || quantityChange === 0) {
    return { message: "Stock quantity change cannot be zero." };
  }

  if (
    (body.movement_type === "Stock In" && quantityChange < 0) ||
    (body.movement_type === "Stock Out" && quantityChange > 0)
  ) {
    return {
      message:
        "Stock In must be positive and Stock Out must be negative.",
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

const handleDatabaseError = (error: any, res: Response) => {
  if (isDuplicateKeyError(error) || error?.code === "23505") {
    return res.status(409).json({
      success: false,
      message: "This record already exists or uses a duplicate code.",
    });
  }

  if (error?.code === "FOREIGN_KEY_VIOLATION" || error?.code === "23503") {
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

export const listItems = async (_req: Request, res: Response) => {
  try {
    const [items, summary] = await Promise.all([
      listInventoryItems(),
      getInventorySummary(),
    ]);

    return res.json({
      success: true,
      inventory_items: items.rows,
      summary: summary.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const listProducts = async (_req: Request, res: Response) => {
  try {
    const result = await listAvailableInventoryProducts();

    return res.json({ success: true, products: result.rows });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const createItem = async (req: Request, res: Response) => {
  const { input, message } = getInventoryItemInput(req.body);

  if (!input) {
    return res.status(400).json({ success: false, message });
  }

  try {
    const result = await createInventoryItem(input);

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Only an existing product can be tracked in inventory.",
      });
    }

    const item = await getInventoryItemById(result.rows[0].id);

    return res.status(201).json({
      success: true,
      message: "Product added to inventory successfully.",
      inventory_item: item.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const updateItem = async (req: Request, res: Response) => {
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
    const result = await updateInventoryItem(
      req.params.id,
      reorderLevel
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Inventory item not found.",
      });
    }

    const item = await getInventoryItemById(result.rows[0].id);

    return res.json({
      success: true,
      message: "Inventory item updated successfully.",
      inventory_item: item.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const getItem = async (req: Request, res: Response) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid inventory item ID.",
    });
  }

  try {
    const result = await getInventoryItemById(req.params.id);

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
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const removeItem = async (req: Request, res: Response) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid inventory item ID.",
    });
  }

  try {
    const result = await deleteInventoryItem(req.params.id);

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
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const listSupplierRecords = async (_req: Request, res: Response) => {
  try {
    const result = await listSuppliers();

    return res.json({ success: true, suppliers: result.rows });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const getSupplier = async (req: Request, res: Response) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid supplier ID.",
    });
  }

  try {
    const result = await getSupplierById(req.params.id);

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
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const createSupplierRecord = async (req: Request, res: Response) => {
  const { input, message } = getSupplierInput(req.body);

  if (!input) {
    return res.status(400).json({ success: false, message });
  }

  try {
    const result = await createSupplier(input);

    return res.status(201).json({
      success: true,
      message: "Supplier created successfully.",
      supplier: result.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const updateSupplierRecord = async (req: Request, res: Response) => {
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
    const existing = await getSupplierById(req.params.id);

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found.",
      });
    }

    const result = await updateSupplier(req.params.id, input);

    return res.json({
      success: true,
      message: "Supplier updated successfully.",
      supplier: result.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const removeSupplier = async (req: Request, res: Response) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid supplier ID.",
    });
  }

  try {
    const result = await deleteSupplier(req.params.id);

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
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const listMovements = async (_req: Request, res: Response) => {
  try {
    const result = await listInventoryMovements();

    return res.json({ success: true, movements: result.rows });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const createMovement = async (req: Request, res: Response) => {
  const { input, message } = getMovementInput(req.body);

  if (!input) {
    return res.status(400).json({ success: false, message });
  }

  try {
    const result = await createStockMovement(input);

    return res.status(201).json({
      success: true,
      message: "Stock movement recorded successfully.",
      movement_id: result.rows[0].id,
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};
