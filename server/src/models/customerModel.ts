
import pool from "../db";

export type CustomerStatus = "Active" | "Inactive";

export interface CustomerInput {
  customer_code: string;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address: string | null;
  tax_number: string | null;
  status: CustomerStatus;
}

export type CustomerCreateInput = Omit<
  CustomerInput,
  "customer_code"
>;

const customerColumns = `
  id,
  customer_code,
  name,
  email,
  phone,
  billing_address,
  tax_number,
  status,
  created_at,
  updated_at
`;

export const listCustomers = async () => {
  return pool.query(
    `SELECT ${customerColumns}
     FROM customers
     ORDER BY created_at DESC, id DESC`
  );
};

export const getCustomerById = async (id: number) => {
  return pool.query(
    `SELECT ${customerColumns}
     FROM customers
     WHERE id = $1`,
    [id]
  );
};

export const createCustomer = async (
  customer: CustomerCreateInput
) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Prevent simultaneous customer creations from
    // generating the same sequence number.
    await client.query(
      "SELECT pg_advisory_xact_lock($1, $2)",
      [73124, 1]
    );

    const sequenceResult = await client.query<{
      max_code: number | string;
    }>(
      `SELECT COALESCE(
         MAX(
           SUBSTRING(
             customer_code FROM '^CUST-([0-9]+)$'
           )::INTEGER
         ),
         0
       ) AS max_code
       FROM customers
       WHERE customer_code ~ '^CUST-[0-9]+$'`
    );

    const nextNumber =
      Number(sequenceResult.rows[0].max_code) + 1;

    const customerCode = `CUST-${String(
      nextNumber
    ).padStart(3, "0")}`;

    const result = await client.query(
      `INSERT INTO customers (
        customer_code,
        name,
        email,
        phone,
        billing_address,
        tax_number,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING ${customerColumns}`,
      [
        customerCode,
        customer.name,
        customer.email,
        customer.phone,
        customer.billing_address,
        customer.tax_number,
        customer.status,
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

export const updateCustomer = async (
  id: number,
  customer: CustomerInput
) => {
  return pool.query(
    `UPDATE customers
     SET
       customer_code = $1,
       name = $2,
       email = $3,
       phone = $4,
       billing_address = $5,
       tax_number = $6,
       status = $7,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $8
     RETURNING ${customerColumns}`,
    [
      customer.customer_code,
      customer.name,
      customer.email,
      customer.phone,
      customer.billing_address,
      customer.tax_number,
      customer.status,
      id,
    ]
  );
};

export const deleteCustomer = async (id: number) => {
  return pool.query(
    `DELETE FROM customers
     WHERE id = $1
     RETURNING id`,
    [id]
  );
};
