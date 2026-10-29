"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getInventoryMovementSummary = exports.getAttendanceSummary = exports.getPayrollTrend = exports.getInvoiceStatusBreakdown = exports.getRevenueTrend = exports.getAnalyticsSummary = void 0;
const db_1 = __importDefault(require("../db"));
/* =========================================================
   BUSINESS SUMMARY
   ========================================================= */
const getAnalyticsSummary = async ({ fromDate, toDate, }) => {
    return db_1.default.query(`
      SELECT
        (
          SELECT COALESCE(SUM(total_amount), 0)
          FROM invoices
          WHERE invoice_date >= $1::date
            AND invoice_date <= $2::date
            AND status <> 'Cancelled'
        ) AS total_revenue,

        (
          SELECT COALESCE(SUM(paid_amount), 0)
          FROM invoices
          WHERE invoice_date >= $1::date
            AND invoice_date <= $2::date
            AND status <> 'Cancelled'
        ) AS total_collected,

        (
          SELECT COALESCE(SUM(outstanding_amount), 0)
          FROM invoices
          WHERE invoice_date >= $1::date
            AND invoice_date <= $2::date
            AND status <> 'Cancelled'
        ) AS total_outstanding,

        (
          SELECT COUNT(*)::int
          FROM invoices
          WHERE invoice_date >= $1::date
            AND invoice_date <= $2::date
        ) AS total_invoices,

        (
          SELECT COALESCE(
            SUM(
              inventory_items.current_stock
              * products_services.unit_price
            ),
            0
          )
          FROM inventory_items
          JOIN products_services
            ON products_services.id =
               inventory_items.product_service_id
        ) AS inventory_value,

        (
          SELECT COUNT(*)::int
          FROM inventory_items
          WHERE reorder_level > 0
            AND current_stock <= reorder_level
        ) AS low_stock_items,

        (
          SELECT COUNT(*)::int
          FROM inventory_items
          WHERE current_stock = 0
        ) AS out_of_stock_items,

        (
          SELECT COALESCE(SUM(net_salary), 0)
          FROM payroll_records
          WHERE payroll_month >=
            DATE_TRUNC(
              'month',
              $1::date
            )::date
          AND payroll_month <
            (
              DATE_TRUNC(
                'month',
                $2::date
              ) + INTERVAL '1 month'
            )::date
          AND status IN ('Processed', 'Paid')
        ) AS payroll_cost,

        (
          SELECT COUNT(*)::int
          FROM employees
          WHERE status = 'Active'
        ) AS active_employees
    `, [fromDate, toDate]);
};
exports.getAnalyticsSummary = getAnalyticsSummary;
/* =========================================================
   REVENUE TREND
   ========================================================= */
const getRevenueTrend = async ({ fromDate, toDate, }) => {
    return db_1.default.query(`
      SELECT
        TO_CHAR(
          DATE_TRUNC('month', invoice_date),
          'YYYY-MM'
        ) AS month,

        COALESCE(
          SUM(total_amount),
          0
        ) AS revenue,

        COALESCE(
          SUM(paid_amount),
          0
        ) AS collected,

        COALESCE(
          SUM(outstanding_amount),
          0
        ) AS outstanding

      FROM invoices

      WHERE invoice_date >= $1::date
        AND invoice_date <= $2::date
        AND status <> 'Cancelled'

      GROUP BY DATE_TRUNC(
        'month',
        invoice_date
      )

      ORDER BY DATE_TRUNC(
        'month',
        invoice_date
      )
    `, [fromDate, toDate]);
};
exports.getRevenueTrend = getRevenueTrend;
/* =========================================================
   INVOICE STATUS
   ========================================================= */
const getInvoiceStatusBreakdown = async ({ fromDate, toDate, }) => {
    return db_1.default.query(`
      SELECT
        status,
        COUNT(*)::int AS count

      FROM invoices

      WHERE invoice_date >= $1::date
        AND invoice_date <= $2::date

      GROUP BY status

      ORDER BY count DESC
    `, [fromDate, toDate]);
};
exports.getInvoiceStatusBreakdown = getInvoiceStatusBreakdown;
/* =========================================================
   PAYROLL TREND
   ========================================================= */
const getPayrollTrend = async ({ fromDate, toDate, }) => {
    return db_1.default.query(`
      SELECT
        TO_CHAR(
          DATE_TRUNC(
            'month',
            payroll_month
          ),
          'YYYY-MM'
        ) AS month,

        COALESCE(
          SUM(net_salary),
          0
        ) AS net_payroll,

        COALESCE(
          SUM(gross_salary),
          0
        ) AS gross_payroll,

        COALESCE(
          SUM(allowances),
          0
        ) AS allowances,

        COALESCE(
          SUM(deductions),
          0
        ) AS deductions

      FROM payroll_records

      WHERE payroll_month >=
        DATE_TRUNC(
          'month',
          $1::date
        )::date

        AND payroll_month <
        (
          DATE_TRUNC(
            'month',
            $2::date
          ) + INTERVAL '1 month'
        )::date

        AND status IN (
          'Processed',
          'Paid'
        )

      GROUP BY DATE_TRUNC(
        'month',
        payroll_month
      )

      ORDER BY DATE_TRUNC(
        'month',
        payroll_month
      )
    `, [fromDate, toDate]);
};
exports.getPayrollTrend = getPayrollTrend;
/* =========================================================
   ATTENDANCE SUMMARY
   ========================================================= */
const getAttendanceSummary = async ({ fromDate, toDate, }) => {
    return db_1.default.query(`
      SELECT

        COUNT(*) FILTER (
          WHERE status = 'Present'
        )::int AS present,

        COUNT(*) FILTER (
          WHERE status = 'Absent'
        )::int AS absent,

        COUNT(*) FILTER (
          WHERE status = 'Leave'
        )::int AS leave,

        COUNT(*) FILTER (
          WHERE status = 'Half Day'
        )::int AS half_day

      FROM attendance_records

      WHERE attendance_date >= $1::date
        AND attendance_date <= $2::date
    `, [fromDate, toDate]);
};
exports.getAttendanceSummary = getAttendanceSummary;
/* =========================================================
   INVENTORY MOVEMENT SUMMARY
   ========================================================= */
const getInventoryMovementSummary = async ({ fromDate, toDate, }) => {
    return db_1.default.query(`
      SELECT

        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'Stock In'
              THEN quantity_change
              ELSE 0
            END
          ),
          0
        ) AS stock_in,

        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'Stock Out'
              THEN ABS(quantity_change)
              ELSE 0
            END
          ),
          0
        ) AS stock_out,

        COUNT(*)::int AS total_movements

      FROM inventory_movements

      WHERE movement_date >= $1::date
        AND movement_date <= $2::date
    `, [fromDate, toDate]);
};
exports.getInventoryMovementSummary = getInventoryMovementSummary;
