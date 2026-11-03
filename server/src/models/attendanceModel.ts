import pool from "../db";

export type AttendanceStatus =
  | "Present"
  | "Absent"
  | "Leave"
  | "Half Day";

export interface AttendanceInput {
  employee_id: number;
  attendance_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  status: AttendanceStatus;
  notes: string | null;
}

export interface AttendanceFilters {
  date?: string;
  employee_id?: number;
  status?: AttendanceStatus;
  date_from?: string;
  date_to?: string;
}

const attendanceColumns = `
  attendance_records.id,
  attendance_records.employee_id,
  -- Keep date-only values out of JavaScript Date timezone conversion.
  TO_CHAR(attendance_records.attendance_date, 'YYYY-MM-DD') AS attendance_date,
  attendance_records.check_in_at,
  attendance_records.check_out_at,
  attendance_records.status,
  attendance_records.notes,
  attendance_records.created_at,
  attendance_records.updated_at,
  employees.employee_code,
  employees.first_name,
  employees.last_name,
  employees.department,
  employees.position
`;

const buildFilterQuery = (
  filters: AttendanceFilters,
  tableAlias = "attendance_records"
) => {
  const clauses: string[] = [];
  const values: Array<string | number> = [];

  const addClause = (column: string, value: string | number) => {
    values.push(value);
    clauses.push(`${tableAlias}.${column} = $${values.length}`);
  };

  if (filters.date) {
    addClause("attendance_date", filters.date);
  }

  if (filters.employee_id) {
    addClause("employee_id", filters.employee_id);
  }

  if (filters.status) {
    addClause("status", filters.status);
  }

  if (filters.date_from) {
    values.push(filters.date_from);
    clauses.push(`${tableAlias}.attendance_date >= $${values.length}`);
  }

  if (filters.date_to) {
    values.push(filters.date_to);
    clauses.push(`${tableAlias}.attendance_date <= $${values.length}`);
  }

  return {
    whereClause: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
    values,
  };
};

export const listAttendance = async (filters: AttendanceFilters) => {
  const { whereClause, values } = buildFilterQuery(filters);

  return pool.query(
    `SELECT ${attendanceColumns}
     FROM attendance_records
     JOIN employees ON employees.id = attendance_records.employee_id
     ${whereClause}
     ORDER BY attendance_records.attendance_date DESC,
       employees.first_name ASC,
       employees.last_name ASC`,
    values
  );
};

export const getAttendanceById = async (id: number) => {
  return pool.query(
    `SELECT ${attendanceColumns}
     FROM attendance_records
     JOIN employees ON employees.id = attendance_records.employee_id
     WHERE attendance_records.id = $1`,
    [id]
  );
};

export const createAttendance = async (attendance: AttendanceInput) => {
  return pool.query(
    `INSERT INTO attendance_records (
      employee_id,
      attendance_date,
      check_in_at,
      check_out_at,
      status,
      notes
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id`,
    [
      attendance.employee_id,
      attendance.attendance_date,
      attendance.check_in_at,
      attendance.check_out_at,
      attendance.status,
      attendance.notes,
    ]
  );
};

export const updateAttendance = async (
  id: number,
  attendance: AttendanceInput
) => {
  return pool.query(
    `UPDATE attendance_records
     SET
       employee_id = $1,
       attendance_date = $2,
       check_in_at = $3,
       check_out_at = $4,
       status = $5,
       notes = $6,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $7
     RETURNING id`,
    [
      attendance.employee_id,
      attendance.attendance_date,
      attendance.check_in_at,
      attendance.check_out_at,
      attendance.status,
      attendance.notes,
      id,
    ]
  );
};

export const deleteAttendance = async (id: number) => {
  return pool.query(
    "DELETE FROM attendance_records WHERE id = $1 RETURNING id",
    [id]
  );
};

export const getAttendanceSummary = async (filters: AttendanceFilters) => {
  const { whereClause, values } = buildFilterQuery(filters);

  const totals = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'Present')::int AS present,
       COUNT(*) FILTER (WHERE status = 'Absent')::int AS absent,
       COUNT(*) FILTER (WHERE status = 'Leave')::int AS leave,
       COUNT(*) FILTER (WHERE status = 'Half Day')::int AS half_day,
       COUNT(*)::int AS marked
     FROM attendance_records
     ${whereClause}`,
    values
  );

  const employeeValues = filters.employee_id ? [filters.employee_id] : [];
  const employeeScope = filters.employee_id ? "AND id = $1" : "";
  const employees = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM employees
     WHERE status = 'Active' ${employeeScope}`,
    employeeValues
  );

  return {
    totals: totals.rows[0],
    activeEmployees: employees.rows[0].total as number,
  };
};

export const getAttendanceForEmployee = async (
  employeeId: number,
  filters: Omit<AttendanceFilters, "employee_id">
) => {
  return listAttendance({ ...filters, employee_id: employeeId });
};

export const findTodayAttendance = async (
  employeeId: number,
  attendanceDate: string
) => {
  return pool.query(
    `SELECT id, employee_id, attendance_date, check_in_at, check_out_at, status
     FROM attendance_records
     WHERE employee_id = $1 AND attendance_date = $2`,
    [employeeId, attendanceDate]
  );
};

export const findEmployeeByUserId = async (userId: number) => {
  return pool.query(
    `SELECT id, employee_code, first_name, last_name
     FROM employees
     WHERE user_id = $1`,
    [userId]
  );
};

export const checkInAttendance = async (
  id: number,
  checkInAt: string
) => {
  return pool.query(
    `UPDATE attendance_records
     SET
       status = 'Present',
       check_in_at = $1,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $2
       AND check_in_at IS NULL
       AND check_out_at IS NULL
     RETURNING id`,
    [checkInAt, id]
  );
};

export const checkOutAttendance = async (
  id: number,
  checkOutAt: string,
  status: Extract<AttendanceStatus, "Present" | "Half Day">
) => {
  return pool.query(
    `UPDATE attendance_records
     SET
       check_out_at = $1,
       status = $2,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $3
       AND check_in_at IS NOT NULL
       AND check_out_at IS NULL
       AND check_in_at < $1
     RETURNING id`,
    [checkOutAt, status, id]
  );
};
