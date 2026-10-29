"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteCustomer = exports.updateCustomer = exports.createCustomer = exports.getCustomerById = exports.listCustomers = void 0;
const db_1 = __importDefault(require("../db"));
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
const listCustomers = async () => {
    return db_1.default.query(`SELECT ${customerColumns}
     FROM customers
     ORDER BY created_at DESC, id DESC`);
};
exports.listCustomers = listCustomers;
const getCustomerById = async (id) => {
    return db_1.default.query(`SELECT ${customerColumns}
     FROM customers
     WHERE id = $1`, [id]);
};
exports.getCustomerById = getCustomerById;
const createCustomer = async (customer) => {
    const client = await db_1.default.connect();
    try {
        await client.query("BEGIN");
        // Prevent simultaneous customer creations from
        // generating the same sequence number.
        await client.query("SELECT pg_advisory_xact_lock($1, $2)", [73124, 1]);
        const sequenceResult = await client.query(`SELECT COALESCE(
         MAX(
           SUBSTRING(
             customer_code FROM '^CUST-([0-9]+)$'
           )::INTEGER
         ),
         0
       ) AS max_code
       FROM customers
       WHERE customer_code ~ '^CUST-[0-9]+$'`);
        const nextNumber = Number(sequenceResult.rows[0].max_code) + 1;
        const customerCode = `CUST-${String(nextNumber).padStart(3, "0")}`;
        const result = await client.query(`INSERT INTO customers (
        customer_code,
        name,
        email,
        phone,
        billing_address,
        tax_number,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING ${customerColumns}`, [
            customerCode,
            customer.name,
            customer.email,
            customer.phone,
            customer.billing_address,
            customer.tax_number,
            customer.status,
        ]);
        await client.query("COMMIT");
        return result;
    }
    catch (error) {
        await client.query("ROLLBACK");
        throw error;
    }
    finally {
        client.release();
    }
};
exports.createCustomer = createCustomer;
const updateCustomer = async (id, customer) => {
    return db_1.default.query(`UPDATE customers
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
     RETURNING ${customerColumns}`, [
        customer.customer_code,
        customer.name,
        customer.email,
        customer.phone,
        customer.billing_address,
        customer.tax_number,
        customer.status,
        id,
    ]);
};
exports.updateCustomer = updateCustomer;
const deleteCustomer = async (id) => {
    return db_1.default.query(`DELETE FROM customers
     WHERE id = $1
     RETURNING id`, [id]);
};
exports.deleteCustomer = deleteCustomer;
