import { Request, Response } from "express";

import {
  createProductService as createProductServiceModel,
  deleteProductService as deleteProductServiceModel,
  getProductServiceById,
  listProductServices,
  updateProductService as updateProductServiceModel,
  ProductServiceCreateInput,
  ProductServiceInput,
  ProductServiceStatus,
  ProductServiceType,
} from "../models/productServiceModel";

const isValidId = (value: string | string[]) => {
  if (Array.isArray(value)) {
    return false;
  }

  const id = Number(value);
  return Number.isInteger(id) && id > 0;
};

const isValidItemType = (
  value: unknown
): value is ProductServiceType =>
  value === "Product" || value === "Service";

const isValidStatus = (
  value: unknown
): value is ProductServiceStatus =>
  value === "Active" || value === "Inactive";

const normalizeNullableString = (value: unknown): string | null => {
  if (value === undefined || value === null) {
    return null;
  }

  const normalized = String(value).trim();
  return normalized === "" ? null : normalized;
};

const isValidNonNegativeNumber = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0;

const isValidTaxRate = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 100;

type ProductServiceFields = Omit<ProductServiceInput, "item_code">;

const buildProductServiceFields = (
  body: any
): ProductServiceFields | null => {
  const {
    name,
    description,
    item_type,
    unit,
    unit_price,
    tax_rate,
    status,
  } = body ?? {};

  if (typeof name !== "string" || name.trim() === "") {
    return null;
  }

  if (!isValidItemType(item_type)) {
    return null;
  }

  if (typeof unit !== "string" || unit.trim() === "") {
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
    name: name.trim(),
    description: normalizeNullableString(description),
    item_type,
    unit: unit.trim(),
    unit_price,
    tax_rate,
    status,
  };
};

const buildProductServiceUpdateInput = (
  body: any
): ProductServiceInput | null => {
  const item_code = body?.item_code;

  if (typeof item_code !== "string" || item_code.trim() === "") {
    return null;
  }

  const fields = buildProductServiceFields(body);
  if (!fields) {
    return null;
  }

  return {
    item_code: item_code.trim(),
    ...fields,
  };
};

/* LIST PRODUCTS / SERVICES */
export const list = async (_req: Request, res: Response) => {
  try {
    const result = await listProductServices();

    return res.json({
      success: true,
      products_services: result.rows,
    });
  } catch (error) {
    console.error("List products/services error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch products/services.",
    });
  }
};

/* GET PRODUCT / SERVICE */
export const getById = async (req: Request, res: Response) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product/service ID.",
      });
    }

    const result = await getProductServiceById(Number(req.params.id));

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
  } catch (error) {
    console.error("Get product/service error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch product/service.",
    });
  }
};

/* CREATE PRODUCT / SERVICE */
export const create = async (req: Request, res: Response) => {
  try {
    // The server generates item_code; the request must not supply it.
    const input: ProductServiceCreateInput | null =
      buildProductServiceFields(req.body);

    if (!input) {
      const body = req.body ?? {};

      if (typeof body.name !== "string" || body.name.trim() === "") {
        return res.status(400).json({
          success: false,
          message: "Product/service name is required.",
        });
      }

      if (!isValidItemType(body.item_type)) {
        return res.status(400).json({
          success: false,
          message: "Invalid product/service type.",
        });
      }

      if (typeof body.unit !== "string" || body.unit.trim() === "") {
        return res.status(400).json({
          success: false,
          message: "Unit is required.",
        });
      }

      if (!isValidNonNegativeNumber(body.unit_price)) {
        return res.status(400).json({
          success: false,
          message: "Unit price must be a non-negative number.",
        });
      }

      if (!isValidTaxRate(body.tax_rate)) {
        return res.status(400).json({
          success: false,
          message: "Tax rate must be between 0 and 100.",
        });
      }

      if (!isValidStatus(body.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid product/service status.",
        });
      }

      return res.status(400).json({
        success: false,
        message: "Invalid product/service details.",
      });
    }

    const result = await createProductServiceModel(input);

    return res.status(201).json({
      success: true,
      message: "Product/service created successfully.",
      product_service: result.rows[0],
    });
  } catch (error: any) {
    console.error("Create product/service error:", error);

    if (error?.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Generated item code already exists. Please try again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create product/service.",
    });
  }
};

/* UPDATE PRODUCT / SERVICE */
export const update = async (req: Request, res: Response) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product/service ID.",
      });
    }

    const id = Number(req.params.id);
    const input = buildProductServiceUpdateInput(req.body);

    if (!input) {
      return res.status(400).json({
        success: false,
        message:
          "Valid item code, name, type, unit, price, tax rate, and status are required.",
      });
    }

    const existing = await getProductServiceById(id);

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product/service not found.",
      });
    }

    const result = await updateProductServiceModel(id, input);

    return res.json({
      success: true,
      message: "Product/service updated successfully.",
      product_service: result.rows[0],
    });
  } catch (error: any) {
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

/* DELETE PRODUCT / SERVICE */
export const remove = async (req: Request, res: Response) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product/service ID.",
      });
    }

    const result = await deleteProductServiceModel(Number(req.params.id));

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
  } catch (error) {
    console.error("Delete product/service error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete product/service.",
    });
  }
};
