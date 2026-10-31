import pool from "../db";
import type { PoolClient } from "pg";

export interface EmployeeInput {
  user_id: number | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  joining_date: string;
  salary: number;
  status: "Active" | "Inactive";
}

export type ProvisionedAccountRole = "Employee" | "Manager";

export interface ProvisionedEmployeeInput extends Omit<
  EmployeeInput,
  "user_id" | "employee_code" | "email"
> {
  role: ProvisionedAccountRole;
  password_hash: string;
}

const employeeColumns = `
  id,
  user_id,
  employee_code,
  first_name,
  last_name,
  email,
  phone,
  department,
  position,
  joining_date,
  salary,
  status,
  created_at,
  updated_at
`;

export const getEmployees = async () => {
  return pool.query(
    `SELECT employees.*, roles.name AS role
     FROM employees
     LEFT JOIN users ON users.id = employees.user_id
     LEFT JOIN roles ON roles.id = users.role_id
     ORDER BY employees.created_at DESC, employees.id DESC`,
  );
};

export const getEmployeeById = async (id: number) => {
  return pool.query(
    `SELECT employees.*, roles.name AS role
     FROM employees
     LEFT JOIN users ON users.id = employees.user_id
     LEFT JOIN roles ON roles.id = users.role_id
     WHERE employees.id = $1`,
    [id],
  );
};

export const getDepartments = async () => {
  return pool.query<{ name: string }>(
    `SELECT name
     FROM departments
     ORDER BY LOWER(name), name`,
  );
};

export const createDepartment = async (name: string) => {
  return pool.query<{ name: string }>(
    `INSERT INTO departments (name)
     VALUES ($1)
     RETURNING name`,
    [name],
  );
};

export const createEmployee = async (employee: EmployeeInput) => {
  return pool.query(
    `INSERT INTO employees (
      user_id,
      employee_code,
      first_name,
      last_name,
      email,
      phone,
      department,
      position,
      joining_date,
      salary,
      status
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    RETURNING ${employeeColumns}`,
    [
      employee.user_id,
      employee.employee_code,
      employee.first_name,
      employee.last_name,
      employee.email,
      employee.phone,
      employee.department,
      employee.position,
      employee.joining_date,
      employee.salary,
      employee.status,
    ],
  );
};

const ACCOUNT_IDENTIFIER_LOCK = 214582039;
const COMPANY_EMAIL_DOMAIN = "eh.ac.in";

const getMaximumSuffix = async (
  client: PoolClient,
  query: string,
  pattern: string,
) => {
  const result = await client.query<{ max_suffix: string | number }>(query, [
    pattern,
  ]);

  return Number(result.rows[0]?.max_suffix || 0);
};

const getNextProvisioningIdentifiers = async (
  client: PoolClient,
  role: ProvisionedAccountRole,
) => {
  await client.query("SELECT pg_advisory_xact_lock($1)", [
    ACCOUNT_IDENTIFIER_LOCK,
  ]);

  const nextEmployeeCodeSuffix =
    (await getMaximumSuffix(
      client,
      `SELECT COALESCE(MAX((regexp_match(employee_code, $1))[1]::integer), 0) AS max_suffix
       FROM employees
       WHERE employee_code ~ $1`,
      "^EH_EMP_([0-9]+)$",
    )) + 1;

  const emailPrefix = role === "Manager" ? "manager" : "employee";
  const nextEmailSuffix =
    (await getMaximumSuffix(
      client,
      `SELECT COALESCE(MAX((regexp_match(alias, $1))[1]::integer), 0) AS max_suffix
       FROM (
         SELECT LOWER(email) AS alias FROM users
         UNION ALL
         SELECT LOWER(email) AS alias FROM employees
       ) AS existing_aliases
       WHERE alias ~ $1`,
      `^${emailPrefix}([0-9]+)@eh\\.ac\\.in$`,
    )) + 1;

  return {
    employee_code: `EH_EMP_${String(nextEmployeeCodeSuffix).padStart(3, "0")}`,
    email: `${emailPrefix}${String(nextEmailSuffix).padStart(3, "0")}@${COMPANY_EMAIL_DOMAIN}`,
  };
};

export const createProvisionedEmployee = async (
  employee: ProvisionedEmployeeInput,
) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const roleResult = await client.query<{ id: number; name: string }>(
      `SELECT id, name
       FROM roles
       WHERE name = $1`,
      [employee.role],
    );

    const role = roleResult.rows[0];

    if (!role) {
      throw new Error(`Required role ${employee.role} does not exist.`);
    }

    const identifiers = await getNextProvisioningIdentifiers(
      client,
      employee.role,
    );
    const accountName = `${employee.first_name} ${employee.last_name}`.trim();

    const userResult = await client.query<{
      id: number;
      name: string;
      email: string;
    }>(
      `INSERT INTO users (
         name,
         email,
         password_hash,
         role_id,
         must_change_password
       )
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, name, email`,
      [accountName, identifiers.email, employee.password_hash, role.id],
    );

    const user = userResult.rows[0];

    const employeeResult = await client.query(
      `INSERT INTO employees (
         user_id,
         employee_code,
         first_name,
         last_name,
         email,
         phone,
         department,
         position,
         joining_date,
         salary,
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING ${employeeColumns}`,
      [
        user.id,
        identifiers.employee_code,
        employee.first_name,
        employee.last_name,
        identifiers.email,
        employee.phone,
        employee.department,
        employee.position,
        employee.joining_date,
        employee.salary,
        employee.status,
      ],
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return {
      employee: employeeResult.rows[0],
      account: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: role.name,
        must_change_password: true,
      },
    };
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

    throw error;
  } finally {
    client.release();
  }
};

export const createAccountForExistingEmployee = async (
  employeeId: number,
  roleName: ProvisionedAccountRole,
  passwordHash: string,
) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    // Lock the existing employee to prevent concurrent account creation.
    const employeeResult = await client.query<{
      id: number;
      user_id: number | null;
      first_name: string;
      last_name: string;
      email: string;
    }>(
      `SELECT id, user_id, first_name, last_name, email
       FROM employees
       WHERE id = $1
       FOR UPDATE`,
      [employeeId],
    );

    const employee = employeeResult.rows[0];

    if (!employee) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    if (employee.user_id !== null) {
      throw new Error("EMPLOYEE_ACCOUNT_ALREADY_LINKED");
    }

    const roleResult = await client.query<{
      id: number;
      name: string;
    }>(
      `SELECT id, name
       FROM roles
       WHERE name = $1`,
      [roleName],
    );

    const role = roleResult.rows[0];

    if (!role) {
      throw new Error("ROLE_NOT_FOUND");
    }

    const email = employee.email.trim().toLowerCase();

    if (!email) {
      throw new Error("EMPLOYEE_EMAIL_MISSING");
    }

    // Do not take over an email already assigned to another user.
    const existingUser = await client.query(
      `SELECT id
       FROM users
       WHERE LOWER(email) = $1`,
      [email],
    );

    if (existingUser.rows.length > 0) {
      throw new Error("LOGIN_EMAIL_ALREADY_EXISTS");
    }

    const accountName = `${employee.first_name} ${employee.last_name}`.trim();

    const userResult = await client.query<{
      id: number;
      name: string;
      email: string;
    }>(
      `INSERT INTO users (
         name,
         email,
         password_hash,
         role_id,
         must_change_password
       )
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, name, email`,
      [accountName, email, passwordHash, role.id],
    );

    const user = userResult.rows[0];

    const updatedEmployee = await client.query(
      `UPDATE employees
       SET user_id = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
         AND user_id IS NULL
       RETURNING ${employeeColumns}`,
      [user.id, employeeId],
    );

    if (updatedEmployee.rows.length === 0) {
      throw new Error("EMPLOYEE_ACCOUNT_LINK_FAILED");
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return {
      employee: updatedEmployee.rows[0],
      account: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: role.name,
        must_change_password: true,
      },
    };
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

    throw error;
  } finally {
    client.release();
  }
};

export const updateEmployee = async (id: number, employee: EmployeeInput) => {
  return pool.query(
    `UPDATE employees
     SET
       user_id = $1,
       employee_code = $2,
       first_name = $3,
       last_name = $4,
       email = $5,
       phone = $6,
       department = $7,
       position = $8,
       joining_date = $9,
       salary = $10,
       status = $11,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $12
     RETURNING ${employeeColumns}`,
    [
      employee.user_id,
      employee.employee_code,
      employee.first_name,
      employee.last_name,
      employee.email,
      employee.phone,
      employee.department,
      employee.position,
      employee.joining_date,
      employee.salary,
      employee.status,
      id,
    ],
  );
};

export const updateEmployeeAccountRole = async (
  employeeId: number,
  roleName: ProvisionedAccountRole,
) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const employeeResult = await client.query<{
      id: number;
      user_id: number | null;
    }>(
      `SELECT id, user_id
       FROM employees
       WHERE id = $1
       FOR UPDATE`,
      [employeeId],
    );
    const employee = employeeResult.rows[0];

    if (!employee) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }

    if (!employee.user_id) {
      throw new Error("EMPLOYEE_ACCOUNT_NOT_LINKED");
    }

    const roleResult = await client.query<{ id: number; name: string }>(
      `SELECT id, name FROM roles WHERE name = $1`,
      [roleName],
    );
    const role = roleResult.rows[0];

    if (!role) {
      throw new Error("ROLE_NOT_FOUND");
    }

    await client.query(
      `UPDATE users
       SET role_id = $1
       WHERE id = $2`,
      [role.id, employee.user_id],
    );

    const updated = await client.query(
      `SELECT employees.*, roles.name AS role
       FROM employees
       JOIN users ON users.id = employees.user_id
       JOIN roles ON roles.id = users.role_id
       WHERE employees.id = $1`,
      [employeeId],
    );

    await client.query("COMMIT");
    transactionStarted = false;
    return updated;
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }
    throw error;
  } finally {
    client.release();
  }
};

export interface EmployeeDeletionDependencies {
  has_attendance_records: boolean;
  has_payroll_records: boolean;
}

export const getEmployeeDeletionDependencies = async (id: number) => {
  return pool.query<EmployeeDeletionDependencies>(
    `SELECT
       EXISTS (
         SELECT 1
         FROM attendance_records
         WHERE employee_id = $1
       ) AS has_attendance_records,
       EXISTS (
         SELECT 1
         FROM payroll_records
         WHERE employee_id = $1
       ) AS has_payroll_records`,
    [id],
  );
};

export const deleteEmployee = async (id: number) => {
  return pool.query("DELETE FROM employees WHERE id = $1 RETURNING id", [id]);
};
