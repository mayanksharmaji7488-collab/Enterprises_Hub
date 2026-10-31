"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteEmployee = exports.getEmployeeDeletionDependencies = exports.updateEmployeeAccountRole = exports.updateEmployee = exports.createAccountForExistingEmployee = exports.createProvisionedEmployee = exports.createEmployee = exports.createDepartment = exports.getDepartments = exports.getEmployeeById = exports.getEmployees = void 0;
const db_1 = __importDefault(require("../db"));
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
const getEmployees = async () => {
    return db_1.default.query(`SELECT employees.*, roles.name AS role
     FROM employees
     LEFT JOIN users ON users.id = employees.user_id
     LEFT JOIN roles ON roles.id = users.role_id
     ORDER BY employees.created_at DESC, employees.id DESC`);
};
exports.getEmployees = getEmployees;
const getEmployeeById = async (id) => {
    return db_1.default.query(`SELECT employees.*, roles.name AS role
     FROM employees
     LEFT JOIN users ON users.id = employees.user_id
     LEFT JOIN roles ON roles.id = users.role_id
     WHERE employees.id = $1`, [id]);
};
exports.getEmployeeById = getEmployeeById;
const getDepartments = async () => {
    return db_1.default.query(`SELECT name
     FROM departments
     ORDER BY LOWER(name), name`);
};
exports.getDepartments = getDepartments;
const createDepartment = async (name) => {
    return db_1.default.query(`INSERT INTO departments (name)
     VALUES ($1)
     RETURNING name`, [name]);
};
exports.createDepartment = createDepartment;
const createEmployee = async (employee) => {
    return db_1.default.query(`INSERT INTO employees (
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
    RETURNING ${employeeColumns}`, [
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
    ]);
};
exports.createEmployee = createEmployee;
const ACCOUNT_IDENTIFIER_LOCK = 214582039;
const COMPANY_EMAIL_DOMAIN = "eh.ac.in";
const getMaximumSuffix = async (client, query, pattern) => {
    const result = await client.query(query, [
        pattern,
    ]);
    return Number(result.rows[0]?.max_suffix || 0);
};
const getNextProvisioningIdentifiers = async (client, role) => {
    await client.query("SELECT pg_advisory_xact_lock($1)", [
        ACCOUNT_IDENTIFIER_LOCK,
    ]);
    const nextEmployeeCodeSuffix = (await getMaximumSuffix(client, `SELECT COALESCE(MAX((regexp_match(employee_code, $1))[1]::integer), 0) AS max_suffix
       FROM employees
       WHERE employee_code ~ $1`, "^EH_EMP_([0-9]+)$")) + 1;
    const emailPrefix = role === "Manager" ? "manager" : "employee";
    const nextEmailSuffix = (await getMaximumSuffix(client, `SELECT COALESCE(MAX((regexp_match(alias, $1))[1]::integer), 0) AS max_suffix
       FROM (
         SELECT LOWER(email) AS alias FROM users
         UNION ALL
         SELECT LOWER(email) AS alias FROM employees
       ) AS existing_aliases
       WHERE alias ~ $1`, `^${emailPrefix}([0-9]+)@eh\\.ac\\.in$`)) + 1;
    return {
        employee_code: `EH_EMP_${String(nextEmployeeCodeSuffix).padStart(3, "0")}`,
        email: `${emailPrefix}${String(nextEmailSuffix).padStart(3, "0")}@${COMPANY_EMAIL_DOMAIN}`,
    };
};
const createProvisionedEmployee = async (employee) => {
    const client = await db_1.default.connect();
    let transactionStarted = false;
    try {
        await client.query("BEGIN");
        transactionStarted = true;
        const roleResult = await client.query(`SELECT id, name
       FROM roles
       WHERE name = $1`, [employee.role]);
        const role = roleResult.rows[0];
        if (!role) {
            throw new Error(`Required role ${employee.role} does not exist.`);
        }
        const identifiers = await getNextProvisioningIdentifiers(client, employee.role);
        const accountName = `${employee.first_name} ${employee.last_name}`.trim();
        const userResult = await client.query(`INSERT INTO users (
         name,
         email,
         password_hash,
         role_id,
         must_change_password
       )
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, name, email`, [accountName, identifiers.email, employee.password_hash, role.id]);
        const user = userResult.rows[0];
        const employeeResult = await client.query(`INSERT INTO employees (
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
       RETURNING ${employeeColumns}`, [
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
        ]);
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
    }
    catch (error) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
        }
        throw error;
    }
    finally {
        client.release();
    }
};
exports.createProvisionedEmployee = createProvisionedEmployee;
const createAccountForExistingEmployee = async (employeeId, roleName, passwordHash) => {
    const client = await db_1.default.connect();
    let transactionStarted = false;
    try {
        await client.query("BEGIN");
        transactionStarted = true;
        // Lock the existing employee to prevent concurrent account creation.
        const employeeResult = await client.query(`SELECT id, user_id, first_name, last_name, email
       FROM employees
       WHERE id = $1
       FOR UPDATE`, [employeeId]);
        const employee = employeeResult.rows[0];
        if (!employee) {
            throw new Error("EMPLOYEE_NOT_FOUND");
        }
        if (employee.user_id !== null) {
            throw new Error("EMPLOYEE_ACCOUNT_ALREADY_LINKED");
        }
        const roleResult = await client.query(`SELECT id, name
       FROM roles
       WHERE name = $1`, [roleName]);
        const role = roleResult.rows[0];
        if (!role) {
            throw new Error("ROLE_NOT_FOUND");
        }
        const email = employee.email.trim().toLowerCase();
        if (!email) {
            throw new Error("EMPLOYEE_EMAIL_MISSING");
        }
        // Do not take over an email already assigned to another user.
        const existingUser = await client.query(`SELECT id
       FROM users
       WHERE LOWER(email) = $1`, [email]);
        if (existingUser.rows.length > 0) {
            throw new Error("LOGIN_EMAIL_ALREADY_EXISTS");
        }
        const accountName = `${employee.first_name} ${employee.last_name}`.trim();
        const userResult = await client.query(`INSERT INTO users (
         name,
         email,
         password_hash,
         role_id,
         must_change_password
       )
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, name, email`, [accountName, email, passwordHash, role.id]);
        const user = userResult.rows[0];
        const updatedEmployee = await client.query(`UPDATE employees
       SET user_id = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
         AND user_id IS NULL
       RETURNING ${employeeColumns}`, [user.id, employeeId]);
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
    }
    catch (error) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
        }
        throw error;
    }
    finally {
        client.release();
    }
};
exports.createAccountForExistingEmployee = createAccountForExistingEmployee;
const updateEmployee = async (id, employee) => {
    return db_1.default.query(`UPDATE employees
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
     RETURNING ${employeeColumns}`, [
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
    ]);
};
exports.updateEmployee = updateEmployee;
const updateEmployeeAccountRole = async (employeeId, roleName) => {
    const client = await db_1.default.connect();
    let transactionStarted = false;
    try {
        await client.query("BEGIN");
        transactionStarted = true;
        const employeeResult = await client.query(`SELECT id, user_id
       FROM employees
       WHERE id = $1
       FOR UPDATE`, [employeeId]);
        const employee = employeeResult.rows[0];
        if (!employee) {
            throw new Error("EMPLOYEE_NOT_FOUND");
        }
        if (!employee.user_id) {
            throw new Error("EMPLOYEE_ACCOUNT_NOT_LINKED");
        }
        const roleResult = await client.query(`SELECT id, name FROM roles WHERE name = $1`, [roleName]);
        const role = roleResult.rows[0];
        if (!role) {
            throw new Error("ROLE_NOT_FOUND");
        }
        await client.query(`UPDATE users
       SET role_id = $1
       WHERE id = $2`, [role.id, employee.user_id]);
        const updated = await client.query(`SELECT employees.*, roles.name AS role
       FROM employees
       JOIN users ON users.id = employees.user_id
       JOIN roles ON roles.id = users.role_id
       WHERE employees.id = $1`, [employeeId]);
        await client.query("COMMIT");
        transactionStarted = false;
        return updated;
    }
    catch (error) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
        }
        throw error;
    }
    finally {
        client.release();
    }
};
exports.updateEmployeeAccountRole = updateEmployeeAccountRole;
const getEmployeeDeletionDependencies = async (id) => {
    return db_1.default.query(`SELECT
       EXISTS (
         SELECT 1
         FROM attendance_records
         WHERE employee_id = $1
       ) AS has_attendance_records,
       EXISTS (
         SELECT 1
         FROM payroll_records
         WHERE employee_id = $1
       ) AS has_payroll_records`, [id]);
};
exports.getEmployeeDeletionDependencies = getEmployeeDeletionDependencies;
const deleteEmployee = async (id) => {
    return db_1.default.query("DELETE FROM employees WHERE id = $1 RETURNING id", [id]);
};
exports.deleteEmployee = deleteEmployee;
