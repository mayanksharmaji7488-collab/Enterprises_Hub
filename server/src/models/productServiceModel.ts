import pool from "../db";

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

export type ProductServiceCreateInput = Omit<
  ProductServiceInput,
  "item_code"
>;

const productServiceColumns = `
  id,
  item_code,
  name,
  description,
  item_type,
  unit,
  unit_price,
  tax_rate,
  status,
  created_at,
  updated_at
`;

export const listProductServices = async () => {
  return pool.query(
    `SELECT ${productServiceColumns}
     FROM products_services
     ORDER BY created_at DESC, id DESC`
  );
};

export const getProductServiceById = async (id: number) => {
  return pool.query(
    `SELECT ${productServiceColumns}
     FROM products_services
     WHERE id = $1`,
    [id]
  );
};

/**
 * Generate codes on the server so users cannot choose duplicate codes.
 * Products use PROD-001, PROD-002, ...; services use SERV-001, SERV-002, ...
 * A transaction-level advisory lock prevents concurrent creates of the
 * same item type from generating the same next code.
 */
export const createProductService = async (
  productService: ProductServiceCreateInput
) => {
  const client = await pool.connect();

  const prefix = productService.item_type === "Product" ? "PROD" : "SERV";
  const lockKey = productService.item_type === "Product" ? 1 : 2;
  const codePattern = `^${prefix}-([0-9]+)$`;

  try {
    await client.query("BEGIN");

    await client.query(
      "SELECT pg_advisory_xact_lock($1, $2)",
      [73125, lockKey]
    );

    const sequenceResult = await client.query<{ max_code: number | string }>(
      `SELECT COALESCE(
         MAX(SUBSTRING(item_code FROM $1)::INTEGER),
         0
       ) AS max_code
       FROM products_services
       WHERE item_code ~ $2`,
      [codePattern, codePattern]
    );

    const nextNumber = Number(sequenceResult.rows[0]?.max_code ?? 0) + 1;
    const itemCode = `${prefix}-${String(nextNumber).padStart(3, "0")}`;

    const result = await client.query(
      `INSERT INTO products_services (
        item_code,
        name,
        description,
        item_type,
        unit,
        unit_price,
        tax_rate,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING ${productServiceColumns}`,
      [
        itemCode,
        productService.name,
        productService.description,
        productService.item_type,
        productService.unit,
        productService.unit_price,
        productService.tax_rate,
        productService.status,
      ]
    );

    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const updateProductService = async (
  id: number,
  productService: ProductServiceInput
) => {
  return pool.query(
    `UPDATE products_services
     SET
       item_code = $1,
       name = $2,
       description = $3,
       item_type = $4,
       unit = $5,
       unit_price = $6,
       tax_rate = $7,
       status = $8,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $9
     RETURNING ${productServiceColumns}`,
    [
      productService.item_code,
      productService.name,
      productService.description,
      productService.item_type,
      productService.unit,
      productService.unit_price,
      productService.tax_rate,
      productService.status,
      id,
    ]
  );
};

export const deleteProductService = async (id: number) => {
  return pool.query(
    `DELETE FROM products_services
     WHERE id = $1
     RETURNING id`,
    [id]
  );
};
