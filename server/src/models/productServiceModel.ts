import { isValidObjectId } from "../db";
import {
  CounterModel,
  InventoryItemModel,
  InvoiceItemModel,
  ProductServiceModel,
  serializeDoc,
} from "../schemas";

export type ProductServiceType = "Product" | "Service";
export type ProductServiceStatus = "Active" | "Inactive";

export interface ProductServiceInput {
  item_code: string;
  name: string;
  description: string | null;
  item_type: ProductServiceType;
  unit: string;
  unit_price: number;
  tax_rate: number;
  status: ProductServiceStatus;
}

export type ProductServiceCreateInput = Omit<ProductServiceInput, "item_code">;

export const listProductServices = async () => {
  const docs = await ProductServiceModel.find()
    .sort({ created_at: -1, _id: -1 })
    .lean();

  return {
    rows: docs.map((doc) => serializeDoc(doc)!),
  };
};

export const getProductServiceById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await ProductServiceModel.findById(id).lean();
  return {
    rows: doc ? [serializeDoc(doc)!] : [],
  };
};

export const createProductService = async (
  productService: ProductServiceCreateInput
) => {
  const prefix = productService.item_type === "Product" ? "PROD" : "SERV";
  const counterKey =
    productService.item_type === "Product" ? "product_code" : "service_code";

  const counter = await CounterModel.findOneAndUpdate(
    { _id: counterKey },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );

  const itemCode = `${prefix}-${String(counter.seq).padStart(3, "0")}`;

  const created = await ProductServiceModel.create({
    item_code: itemCode,
    name: productService.name,
    description: productService.description,
    item_type: productService.item_type,
    unit: productService.unit,
    unit_price: productService.unit_price,
    tax_rate: productService.tax_rate,
    status: productService.status,
  });

  return {
    rows: [serializeDoc(created)!],
  };
};

export const updateProductService = async (
  id: string,
  productService: ProductServiceInput
) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const updated = await ProductServiceModel.findByIdAndUpdate(
    id,
    {
      item_code: productService.item_code,
      name: productService.name,
      description: productService.description,
      item_type: productService.item_type,
      unit: productService.unit,
      unit_price: productService.unit_price,
      tax_rate: productService.tax_rate,
      status: productService.status,
    },
    { new: true, runValidators: true }
  ).lean();

  return {
    rows: updated ? [serializeDoc(updated)!] : [],
  };
};

export const deleteProductService = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const hasInventoryItem = await InventoryItemModel.exists({
    product_service_id: id,
  });
  if (hasInventoryItem) {
    const error = new Error(
      "Cannot delete product/service referenced by inventory."
    ) as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const deleted = await ProductServiceModel.findByIdAndDelete(id)
    .select("_id")
    .lean();

  if (!deleted) {
    return { rows: [] };
  }

  await InvoiceItemModel.updateMany(
    { product_service_id: id },
    { $set: { product_service_id: null } }
  );

  return {
    rows: [{ id: String(deleted._id) }],
  };
};
