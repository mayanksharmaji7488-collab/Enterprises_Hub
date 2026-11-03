"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkOutAttendance = exports.checkInAttendance = exports.findEmployeeByUserId = exports.findTodayAttendance = exports.getAttendanceForEmployee = exports.getAttendanceSummary = exports.deleteAttendance = exports.updateAttendance = exports.createAttendance = exports.getAttendanceById = exports.listAttendance = void 0;
const db_1 = __importDefault(require("../db"));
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
const buildFilterQuery = (filters, tableAlias = "attendance_records") => {
    const clauses = [];
    const values = [];
    const addClause = (column, value) => {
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
const listAttendance = async (filters) => {
    const { whereClause, values } = buildFilterQuery(filters);
    return db_1.default.query(`SELECT ${attendanceColumns}
     FROM attendance_records
     JOIN employees ON employees.id = attendance_records.employee_id
     ${whereClause}
     ORDER BY attendance_records.attendance_date DESC,
       employees.first_name ASC,
       employees.last_name ASC`, values);
};
exports.listAttendance = listAttendance;
const getAttendanceById = async (id) => {
    return db_1.default.query(`SELECT ${attendanceColumns}
     FROM attendance_records
     JOIN employees ON employees.id = attendance_records.employee_id
     WHERE attendance_records.id = $1`, [id]);
};
exports.getAttendanceById = getAttendanceById;
const createAttendance = async (attendance) => {
    return db_1.default.query(`INSERT INTO attendance_records (
      employee_id,
      attendance_date,
      check_in_at,
      check_out_at,
      status,
      notes
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id`, [
        attendance.employee_id,
        attendance.attendance_date,
        attendance.check_in_at,
        attendance.check_out_at,
        attendance.status,
        attendance.notes,
    ]);
};
exports.createAttendance = createAttendance;
const updateAttendance = async (id, attendance) => {
    return db_1.default.query(`UPDATE attendance_records
     SET
       employee_id = $1,
       attendance_date = $2,
       check_in_at = $3,
       check_out_at = $4,
       status = $5,
       notes = $6,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $7
     RETURNING id`, [
        attendance.employee_id,
        attendance.attendance_date,
        attendance.check_in_at,
        attendance.check_out_at,
        attendance.status,
        attendance.notes,
        id,
    ]);
};
exports.updateAttendance = updateAttendance;
const deleteAttendance = async (id) => {
    return db_1.default.query("DELETE FROM attendance_records WHERE id = $1 RETURNING id", [id]);
};
exports.deleteAttendance = deleteAttendance;
const getAttendanceSummary = async (filters) => {
    const { whereClause, values } = buildFilterQuery(filters);
    const totals = await db_1.default.query(`SELECT
       COUNT(*) FILTER (WHERE status = 'Present')::int AS present,
       COUNT(*) FILTER (WHERE status = 'Absent')::int AS absent,
       COUNT(*) FILTER (WHERE status = 'Leave')::int AS leave,
       COUNT(*) FILTER (WHERE status = 'Half Day')::int AS half_day,
       COUNT(*)::int AS marked
     FROM attendance_records
     ${whereClause}`, values);
    const employeeValues = filters.employee_id ? [filters.employee_id] : [];
    const employeeScope = filters.employee_id ? "AND id = $1" : "";
    const employees = await db_1.default.query(`SELECT COUNT(*)::int AS total
     FROM employees
     WHERE status = 'Active' ${employeeScope}`, employeeValues);
    return {
        totals: totals.rows[0],
        activeEmployees: employees.rows[0].total,
    };
};
exports.getAttendanceSummary = getAttendanceSummary;
const getAttendanceForEmployee = async (employeeId, filters) => {
    return (0, exports.listAttendance)({ ...filters, employee_id: employeeId });
};
exports.getAttendanceForEmployee = getAttendanceForEmployee;
const findTodayAttendance = async (employeeId, attendanceDate) => {
    return db_1.default.query(`SELECT id, employee_id, attendance_date, check_in_at, check_out_at, status
     FROM attendance_records
     WHERE employee_id = $1 AND attendance_date = $2`, [employeeId, attendanceDate]);
};
exports.findTodayAttendance = findTodayAttendance;
const findEmployeeByUserId = async (userId) => {
    return db_1.default.query(`SELECT id, employee_code, first_name, last_name
     FROM employees
     WHERE user_id = $1`, [userId]);
};
exports.findEmployeeByUserId = findEmployeeByUserId;
const checkInAttendance = async (id, checkInAt) => {
    return db_1.default.query(`UPDATE attendance_records
     SET
       status = 'Present',
       check_in_at = $1,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $2
       AND check_in_at IS NULL
       AND check_out_at IS NULL
     RETURNING id`, [checkInAt, id]);
};
exports.checkInAttendance = checkInAttendance;
const checkOutAttendance = async (id, checkOutAt, status) => {
    return db_1.default.query(`UPDATE attendance_records
     SET
       check_out_at = $1,
       status = $2,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $3
       AND check_in_at IS NOT NULL
       AND check_out_at IS NULL
       AND check_in_at < $1
     RETURNING id`, [checkOutAt, status, id]);
};
exports.checkOutAttendance = checkOutAttendance;
