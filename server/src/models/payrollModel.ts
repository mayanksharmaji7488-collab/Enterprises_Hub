import pool from "../db";

export type PayrollStatus = "Draft" | "Processed" | "Paid";

export interface PayrollFilters {
  payroll_month?: string;
  employee_id?: number;
  status?: PayrollStatus;
}

export interface PayrollCreateInput {
  employee_id: number;
  payroll_month: string;
  allowances: number;
  deductions: number;
  status: PayrollStatus;
  payment_date: string | null;
  notes: string | null;
}

export interface PayrollUpdateInput {
  allowances: number;
  deductions: number;
  status: PayrollStatus;
  payment_date: string | null;
  notes: string | null;
}

const payrollColumns = `
  payroll_records.id,
  payroll_records.employee_id,
  -- PostgreSQL DATE is otherwise parsed by node-postgres as a local-midnight
  -- JavaScript Date and serialized as the prior UTC day in Asia/Kolkata.
  TO_CHAR(payroll_records.payroll_month, 'YYYY-MM-DD') AS payroll_month,
  payroll_records.base_salary,
  payroll_records.working_days,
  payroll_records.present_days,
  payroll_records.absent_days,
  payroll_records.leave_days,
  payroll_records.half_days,
  payroll_records.attendance_deduction,
  payroll_records.allowances,
  payroll_records.deductions,
  payroll_records.gross_salary,
  payroll_records.net_salary,
  payroll_records.status,
  payroll_records.payment_date,
  payroll_records.notes,
  payroll_records.created_at,
  payroll_records.updated_at,
  employees.employee_code,
  employees.first_name,
  employees.last_name,
  employees.department,
  employees.position
`;

const buildFilterQuery = (
  filters: PayrollFilters,
  tableAlias = "payroll_records"
) => {
  const clauses: string[] = [];
  const values: Array<string | number> = [];

  const addClause = (column: string, value: string | number) => {
    values.push(value);
    clauses.push(`${tableAlias}.${column} = $${values.length}`);
  };

  if (filters.payroll_month) {
    addClause("payroll_month", filters.payroll_month);
  }

  if (filters.employee_id) {
    addClause("employee_id", filters.employee_id);
  }

  if (filters.status) {
    addClause("status", filters.status);
  }

  return {
    whereClause: clauses.length
      ? `WHERE ${clauses.join(" AND ")}`
      : "",
    values,
  };
};

/* =========================================================
   LIST PAYROLL
   ========================================================= */

export const listPayroll = async (filters: PayrollFilters) => {
  const { whereClause, values } = buildFilterQuery(filters);

  return pool.query(
    `SELECT ${payrollColumns}
     FROM payroll_records
     JOIN employees
       ON employees.id = payroll_records.employee_id
     ${whereClause}
     ORDER BY
       payroll_records.payroll_month DESC,
       employees.first_name ASC,
       employees.last_name ASC`,
    values
  );
};

/* =========================================================
   GET PAYROLL BY ID
   ========================================================= */

export const getPayrollById = async (id: number) => {
  return pool.query(
    `SELECT ${payrollColumns}
     FROM payroll_records
     JOIN employees
       ON employees.id = payroll_records.employee_id
     WHERE payroll_records.id = $1`,
    [id]
  );
};

/* =========================================================
   PAYROLL SUMMARY
   ========================================================= */

export const getPayrollSummary = async (
  filters: PayrollFilters
) => {
  const { whereClause, values } = buildFilterQuery(filters);

  return pool.query(
    `SELECT
       COUNT(*)::int AS total_records,
       COALESCE(SUM(net_salary), 0)::numeric(12,2)
         AS total_payroll,
       COUNT(*) FILTER (
         WHERE status = 'Draft'
       )::int AS draft,
       COUNT(*) FILTER (
         WHERE status = 'Processed'
       )::int AS processed,
       COUNT(*) FILTER (
         WHERE status = 'Paid'
       )::int AS paid
     FROM payroll_records
     ${whereClause}`,
    values
  );
};

/* =========================================================
   FIND EMPLOYEE BY USER ID
   Used by Employee /me payroll endpoint
   ========================================================= */

export const findEmployeeByUserId = async (userId: number) => {
  return pool.query(
    `SELECT
       id,
       employee_code,
       first_name,
       last_name
     FROM employees
     WHERE user_id = $1`,
    [userId]
  );
};

/* =========================================================
   GET PAYROLL FOR EMPLOYEE
   ========================================================= */

export const getPayrollForEmployee = async (
  employeeId: number
) => {
  return pool.query(
    `SELECT ${payrollColumns}
     FROM payroll_records
     JOIN employees
       ON employees.id = payroll_records.employee_id
     WHERE payroll_records.employee_id = $1
     ORDER BY payroll_records.payroll_month DESC`,
    [employeeId]
  );
};

/* =========================================================
   LIST EMPLOYEES AVAILABLE FOR PAYROLL
   ========================================================= */

export const listPayrollEmployees = async () => {
  return pool.query(
    `SELECT
       id,
       employee_code,
       first_name,
       last_name,
       department,
       position,
       salary,
       status
     FROM employees
     WHERE status = 'Active'
     ORDER BY first_name ASC, last_name ASC`
  );
};

/* =========================================================
   FIND EMPLOYEE BY ID
   ========================================================= */

export const findEmployeeById = async (employeeId: number) => {
  return pool.query(
    `SELECT
       id,
       employee_code,
       first_name,
       last_name,
       department,
       position,
       salary,
       status
     FROM employees
     WHERE id = $1`,
    [employeeId]
  );
};

/* =========================================================
   CALCULATE PAYROLL
   Backend calculation only.

   Working days:
   Monday-Friday in selected month.

   Leave:
   Paid.

   Unmarked attendance:
   Does not cause deduction.
   ========================================================= */

export const calculatePayroll = async (
  employeeId: number,
  payrollMonth: string,
  allowances: number,
  deductions: number
) => {
  const employeeResult = await pool.query(
    `SELECT
       id,
       employee_code,
       first_name,
       last_name,
       department,
       position,
       salary,
       status
     FROM employees
     WHERE id = $1`,
    [employeeId]
  );

  if (employeeResult.rows.length === 0) {
    return employeeResult;
  }

  const employee = employeeResult.rows[0];

  const workingDaysResult = await pool.query(
    `SELECT
       COUNT(*)::int AS working_days
     FROM generate_series(
       date_trunc('month', $1::date)::date,
       (
         date_trunc('month', $1::date)
         + INTERVAL '1 month - 1 day'
       )::date,
       INTERVAL '1 day'
     ) AS days(day)
     WHERE EXTRACT(ISODOW FROM days.day) BETWEEN 1 AND 5`,
    [payrollMonth]
  );

  const workingDays = Number(
    workingDaysResult.rows[0].working_days || 0
  );

  const attendanceResult = await pool.query(
    `SELECT
       COUNT(*) FILTER (
         WHERE status = 'Present'
       )::int AS present_days,

       COUNT(*) FILTER (
         WHERE status = 'Absent'
       )::int AS absent_days,

       COUNT(*) FILTER (
         WHERE status = 'Leave'
       )::int AS leave_days,

       COUNT(*) FILTER (
         WHERE status = 'Half Day'
       )::int AS half_days

     FROM attendance_records

     WHERE employee_id = $1

       AND attendance_date >=
         date_trunc('month', $2::date)::date

       AND attendance_date <
         (
           date_trunc('month', $2::date)
           + INTERVAL '1 month'
         )::date`,
    [employeeId, payrollMonth]
  );

  const attendance = attendanceResult.rows[0];

  const presentDays = Number(
    attendance.present_days || 0
  );

  const absentDays = Number(
    attendance.absent_days || 0
  );

  const leaveDays = Number(
    attendance.leave_days || 0
  );

  const halfDays = Number(
    attendance.half_days || 0
  );

  const baseSalary = Number(employee.salary || 0);

  const dailyRate =
    workingDays > 0
      ? baseSalary / workingDays
      : 0;

  const attendanceDeduction =
    dailyRate *
    (absentDays + halfDays * 0.5);

  const grossSalary =
    baseSalary + allowances;

  const netSalary =
    grossSalary -
    attendanceDeduction -
    deductions;

  /*
   * Return a PostgreSQL-style result because the
   * existing payrollController expects result.rows.
   */

  return {
    rows: [
      {
        employee_id: employee.id,
        employee_code: employee.employee_code,
        first_name: employee.first_name,
        last_name: employee.last_name,
        department: employee.department,
        position: employee.position,

        payroll_month: payrollMonth,

        base_salary: Number(
          baseSalary.toFixed(2)
        ),

        working_days: workingDays,

        present_days: presentDays,
        absent_days: absentDays,
        leave_days: leaveDays,
        half_days: halfDays,

        attendance_deduction: Number(
          attendanceDeduction.toFixed(2)
        ),

        allowances: Number(
          allowances.toFixed(2)
        ),

        deductions: Number(
          deductions.toFixed(2)
        ),

        gross_salary: Number(
          grossSalary.toFixed(2)
        ),

        net_salary: Number(
          netSalary.toFixed(2)
        ),
      },
    ],
  };
};

/* =========================================================
   CREATE PAYROLL
   ========================================================= */

export const createPayroll = async (
  calculation: {
    employee_id: number;
    payroll_month: string;
    base_salary: number;
    working_days: number;
    present_days: number;
    absent_days: number;
    leave_days: number;
    half_days: number;
    attendance_deduction: number;
    allowances: number;
    deductions: number;
    gross_salary: number;
    net_salary: number;
  },
  input: PayrollCreateInput
) => {
  return pool.query(
    `INSERT INTO payroll_records (
       employee_id,
       payroll_month,
       base_salary,
       working_days,
       present_days,
       absent_days,
       leave_days,
       half_days,
       attendance_deduction,
       allowances,
       deductions,
       gross_salary,
       net_salary,
       status,
       payment_date,
       notes
     )
     VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8,
       $9, $10, $11, $12, $13, $14, $15, $16
     )
     RETURNING id`,
    [
      calculation.employee_id,
      calculation.payroll_month,
      calculation.base_salary,
      calculation.working_days,
      calculation.present_days,
      calculation.absent_days,
      calculation.leave_days,
      calculation.half_days,
      calculation.attendance_deduction,
      input.allowances,
      input.deductions,
      calculation.gross_salary,
      calculation.net_salary,
      input.status,
      input.payment_date,
      input.notes,
    ]
  );
};

/* =========================================================
   UPDATE PAYROLL
   Only allowances/deductions/status/payment information
   is editable from the existing controller.
   ========================================================= */

export const updatePayroll = async (
  id: number,
  input: PayrollUpdateInput
) => {
  const existingResult = await pool.query(
    `SELECT
       base_salary,
       working_days,
       attendance_deduction
     FROM payroll_records
     WHERE id = $1`,
    [id]
  );

  if (existingResult.rows.length === 0) {
    return existingResult;
  }

  const existing = existingResult.rows[0];

  const grossSalary =
    Number(existing.base_salary) +
    Number(input.allowances);

  const netSalary =
    grossSalary -
    Number(existing.attendance_deduction) -
    Number(input.deductions);

  if (netSalary < 0) {
    return {
      rows: [],
    };
  }

  return pool.query(
    `UPDATE payroll_records
     SET
       allowances = $1,
       deductions = $2,
       gross_salary = $3,
       net_salary = $4,
       status = $5,
       payment_date = $6,
       notes = $7,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $8
     RETURNING id`,
    [
      input.allowances,
      input.deductions,
      grossSalary,
      netSalary,
      input.status,
      input.payment_date,
      input.notes,
      id,
    ]
  );
};

/* =========================================================
   DELETE PAYROLL
   ========================================================= */

export const deletePayroll = async (id: number) => {
  return pool.query(
    `DELETE FROM payroll_records
     WHERE id = $1
     RETURNING id`,
    [id]
  );
};
