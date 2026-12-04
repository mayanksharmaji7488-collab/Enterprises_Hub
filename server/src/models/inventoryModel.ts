import { isValidObjectId, runInTransaction, toObjectId } from "../db";
import {
  InventoryItemModel,
  InventoryMovementModel,
  ProductServiceModel,
  SupplierModel,
  serializeDoc,
  serializeId,
} from "../schemas";

export type SupplierStatus = "Active" | "Inactive";
export type MovementType = "Stock In" | "Stock Out" | "Adjustment";

export interface SupplierInput {
  supplier_code: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: SupplierStatus;
}

export interface InventoryItemInput {
  product_service_id: string;
  reorder_level: number;
}

export interface StockMovementInput {
  inventory_item_id: string;
  supplier_id: string | null;
  movement_type: MovementType;
  quantity_change: number;
  movement_date: string;
  reference_number: string | null;
  notes: string | null;
}

const serializePopulatedInventoryItem = (doc: Record<string, any>): Record<string, any> => {
  const ps =
    doc.product_service_id && typeof doc.product_service_id === "object"
      ? doc.product_service_id
      : null;
  const serialized = serializeDoc(doc)!;
  const currentStock = Number(serialized.current_stock ?? 0);
  const reorderLevel = Number(serialized.reorder_level ?? 0);

  return {
    ...serialized,
    product_service_id: ps
      ? String(ps._id)
      : serializeId(serialized.product_service_id)!,
    item_code: ps?.item_code ?? null,
    name: ps?.name ?? null,
    description: ps?.description ?? null,
    unit: ps?.unit ?? null,
    unit_price: ps?.unit_price ?? 0,
    product_status: ps?.status ?? null,
    is_low_stock: reorderLevel > 0 && currentStock <= reorderLevel,
  };
};

const serializePopulatedMovement = (doc: Record<string, any>) => {
  const ii =
    doc.inventory_item_id && typeof doc.inventory_item_id === "object"
      ? doc.inventory_item_id
      : null;
  const ps =
    ii?.product_service_id && typeof ii.product_service_id === "object"
      ? ii.product_service_id
      : null;
  const sup =
    doc.supplier_id && typeof doc.supplier_id === "object"
      ? doc.supplier_id
      : null;

  const serialized = serializeDoc(doc)!;
  return {
    ...serialized,
    inventory_item_id: ii
      ? String(ii._id)
      : serializeId(serialized.inventory_item_id)!,
    supplier_id: sup ? String(sup._id) : serializeId(serialized.supplier_id),
    product_service_id: ps
      ? String(ps._id)
      : serializeId(ii?.product_service_id),
    item_code: ps?.item_code ?? null,
    product_name: ps?.name ?? null,
    unit: ps?.unit ?? null,
    supplier_code: sup?.supplier_code ?? null,
    supplier_name: sup?.name ?? null,
  };
};

export const listInventoryItems = async () => {
  const docs = await InventoryItemModel.find()
    .populate(
      "product_service_id",
      "item_code name description unit unit_price status"
    )
    .lean();

  const rows = docs.map(serializePopulatedInventoryItem).sort((a, b) => {
    const nameCmp = (a.name || "").localeCompare(b.name || "");
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });

  return { rows };
};

export const getInventoryItemById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await InventoryItemModel.findById(id)
    .populate(
      "product_service_id",
      "item_code name description unit unit_price status"
    )
    .lean();

  return {
    rows: doc ? [serializePopulatedInventoryItem(doc)] : [],
  };
};

export const getInventorySummary = async () => {
  const docs = await InventoryItemModel.find()
    .populate("product_service_id", "unit_price")
    .lean<any[]>();

  let trackedItems = 0;
  let lowStockItems = 0;
  let outOfStockItems = 0;
  let stockValue = 0;

  for (const item of docs) {
    trackedItems += 1;
    const stock = Number(item.current_stock ?? 0);
    const reorder = Number(item.reorder_level ?? 0);
    const unitPrice = Number(item.product_service_id?.unit_price ?? 0);

    if (reorder > 0 && stock <= reorder) {
      lowStockItems += 1;
    }
    if (stock === 0) {
      outOfStockItems += 1;
    }
    stockValue += stock * unitPrice;
  }

  return {
    rows: [
      {
        tracked_items: trackedItems,
        low_stock_items: lowStockItems,
        out_of_stock_items: outOfStockItems,
        stock_value: Number(stockValue.toFixed(2)),
      },
    ],
  };
};

export const listAvailableInventoryProducts = async () => {
  const [products, inventoryItems] = await Promise.all([
    ProductServiceModel.find({ item_type: "Product" })
      .select("item_code name unit unit_price status")
      .sort({ name: 1, _id: 1 })
      .lean(),
    InventoryItemModel.find().select("product_service_id").lean(),
  ]);

  const inventoryByProductId = new Map<string, string>();
  for (const item of inventoryItems) {
    inventoryByProductId.set(
      String(item.product_service_id),
      String(item._id)
    );
  }

  return {
    rows: products.map((ps) => ({
      id: String(ps._id),
      item_code: ps.item_code,
      name: ps.name,
      unit: ps.unit,
      unit_price: ps.unit_price,
      status: ps.status,
      inventory_item_id: inventoryByProductId.get(String(ps._id)) ?? null,
    })),
  };
};

export const createInventoryItem = async (input: InventoryItemInput) => {
  if (!isValidObjectId(input.product_service_id)) {
    return { rows: [] };
  }

  const product = await ProductServiceModel.findOne({
    _id: input.product_service_id,
    item_type: "Product",
  })
    .select("_id")
    .lean();

  if (!product) {
    return { rows: [] };
  }

  const created = await InventoryItemModel.create({
    product_service_id: toObjectId(input.product_service_id),
    reorder_level: input.reorder_level,
  });

  return {
    rows: [{ id: String(created._id) }],
  };
};

export const updateInventoryItem = async (
  id: string,
  reorderLevel: number
) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const updated = await InventoryItemModel.findByIdAndUpdate(
    id,
    { reorder_level: reorderLevel },
    { new: true, runValidators: true }
  )
    .select("_id")
    .lean();

  return {
    rows: updated ? [{ id: String(updated._id) }] : [],
  };
};

export const deleteInventoryItem = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  return runInTransaction(async (session) => {
    const deleted = await InventoryItemModel.findByIdAndDelete(id, { session })
      .select("_id product_service_id")
      .lean();

    if (!deleted) {
      return { rows: [] };
    }

    await InventoryMovementModel.deleteMany(
      { inventory_item_id: id },
      { session }
    );

    return {
      rows: [
        {
          id: String(deleted._id),
          product_service_id: String(deleted.product_service_id),
        },
      ],
    };
  });
};

export const getInventoryItemByProductId = async (productId: string) => {
  if (!isValidObjectId(productId)) {
    return { rows: [] };
  }

  const doc = await InventoryItemModel.findOne({
    product_service_id: productId,
  })
    .populate(
      "product_service_id",
      "item_code name description unit unit_price status"
    )
    .lean();

  return {
    rows: doc ? [serializePopulatedInventoryItem(doc)] : [],
  };
};

export const listSuppliers = async () => {
  const docs = await SupplierModel.find()
    .sort({ name: 1, _id: 1 })
    .lean();

  return {
    rows: docs.map((doc) => serializeDoc(doc)!),
  };
};

export const getSupplierById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await SupplierModel.findById(id).lean();
  return {
    rows: doc ? [serializeDoc(doc)!] : [],
  };
};

export const createSupplier = async (input: SupplierInput) => {
  const created = await SupplierModel.create({
    supplier_code: input.supplier_code,
    name: input.name,
    email: input.email,
    phone: input.phone,
    address: input.address,
    status: input.status,
  });

  return {
    rows: [serializeDoc(created)!],
  };
};

export const updateSupplier = async (id: string, input: SupplierInput) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const updated = await SupplierModel.findByIdAndUpdate(
    id,
    {
      supplier_code: input.supplier_code,
      name: input.name,
      email: input.email,
      phone: input.phone,
      address: input.address,
      status: input.status,
    },
    { new: true, runValidators: true }
  ).lean();

  return {
    rows: updated ? [serializeDoc(updated)!] : [],
  };
};

export const deleteSupplier = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const deleted = await SupplierModel.findByIdAndDelete(id)
    .select("_id")
    .lean();

  if (!deleted) {
    return { rows: [] };
  }

  await InventoryMovementModel.updateMany(
    { supplier_id: id },
    { $set: { supplier_id: null } }
  );

  return {
    rows: [{ id: String(deleted._id) }],
  };
};

export const listInventoryMovements = async () => {
  const docs = await InventoryMovementModel.find()
    .populate({
      path: "inventory_item_id",
      select: "product_service_id",
      populate: {
        path: "product_service_id",
        select: "item_code name unit",
      },
    })
    .populate("supplier_id", "supplier_code name")
    .sort({ movement_date: -1, _id: -1 })
    .limit(100)
    .lean();

  return {
    rows: docs.map(serializePopulatedMovement),
  };
};

export const createStockMovement = async (input: StockMovementInput) => {
  if (!isValidObjectId(input.inventory_item_id)) {
    const error: any = new Error("Inventory item not found.");
    error.code = "INVENTORY_ITEM_NOT_FOUND";
    throw error;
  }

  return runInTransaction(async (session) => {
    const item = await InventoryItemModel.findById(input.inventory_item_id)
      .select("current_stock")
      .session(session)
      .lean();

    if (!item) {
      const error: any = new Error("Inventory item not found.");
      error.code = "INVENTORY_ITEM_NOT_FOUND";
      throw error;
    }

    if (input.supplier_id !== null) {
      if (!isValidObjectId(input.supplier_id)) {
        const error: any = new Error("Supplier not found.");
        error.code = "SUPPLIER_NOT_FOUND";
        throw error;
      }

      const supplierExists = await SupplierModel.findById(input.supplier_id)
        .select("_id")
        .session(session)
        .lean();

      if (!supplierExists) {
        const error: any = new Error("Supplier not found.");
        error.code = "SUPPLIER_NOT_FOUND";
        throw error;
      }
    }

    const previousStock = Number(item.current_stock);
    const newStock = Number((previousStock + input.quantity_change).toFixed(2));

    if (newStock < 0) {
      const error: any = new Error(
        "Stock-out quantity cannot exceed available stock."
      );
      error.code = "INSUFFICIENT_STOCK";
      throw error;
    }

    const [created] = await InventoryMovementModel.create(
      [
        {
          inventory_item_id: toObjectId(input.inventory_item_id),
          supplier_id: input.supplier_id ? toObjectId(input.supplier_id) : null,
          movement_type: input.movement_type,
          quantity_change: input.quantity_change,
          previous_stock: previousStock,
          new_stock: newStock,
          movement_date: input.movement_date,
          reference_number: input.reference_number,
          notes: input.notes,
        },
      ],
      { session }
    );

    await InventoryItemModel.findByIdAndUpdate(
      input.inventory_item_id,
      { current_stock: newStock },
      { session }
    );

    return {
      rows: [{ id: String(created._id) }],
    };
  });
};
