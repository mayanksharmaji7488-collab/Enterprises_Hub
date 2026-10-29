"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAnalytics = void 0;
const analyticsModel_1 = require("../models/analyticsModel");
const isValidDate = (value) => {
    return (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(`${value}T00:00:00Z`)));
};
const getPreviousDateRange = (fromDate, toDate) => {
    const DAY_IN_MS = 24 * 60 * 60 * 1000;
    const currentFrom = new Date(`${fromDate}T00:00:00.000Z`);
    const currentTo = new Date(`${toDate}T00:00:00.000Z`);
    const rangeDays = Math.round((currentTo.getTime() - currentFrom.getTime()) / DAY_IN_MS) + 1;
    const previousTo = new Date(currentFrom.getTime() - DAY_IN_MS);
    const previousFrom = new Date(currentFrom.getTime() - rangeDays * DAY_IN_MS);
    return {
        fromDate: previousFrom.toISOString().slice(0, 10),
        toDate: previousTo.toISOString().slice(0, 10),
    };
};
const getAnalytics = async (req, res) => {
    try {
        const today = new Date();
        const defaultFromDate = new Date(today.getFullYear(), today.getMonth(), 1)
            .toISOString()
            .slice(0, 10);
        const defaultToDate = today.toISOString().slice(0, 10);
        const fromDate = typeof req.query.from === "string" ? req.query.from : defaultFromDate;
        const toDate = typeof req.query.to === "string" ? req.query.to : defaultToDate;
        if (!isValidDate(fromDate) || !isValidDate(toDate)) {
            return res.status(400).json({
                success: false,
                message: "Dates must use YYYY-MM-DD format.",
            });
        }
        if (fromDate > toDate) {
            return res.status(400).json({
                success: false,
                message: "Start date cannot be after end date.",
            });
        }
        const filters = {
            fromDate,
            toDate,
        };
        const previousFilters = getPreviousDateRange(fromDate, toDate);
        const [summary, revenueTrend, invoiceStatus, payrollTrend, attendance, inventoryMovements, previousSummary,] = await Promise.all([
            (0, analyticsModel_1.getAnalyticsSummary)(filters),
            (0, analyticsModel_1.getRevenueTrend)(filters),
            (0, analyticsModel_1.getInvoiceStatusBreakdown)(filters),
            (0, analyticsModel_1.getPayrollTrend)(filters),
            (0, analyticsModel_1.getAttendanceSummary)(filters),
            (0, analyticsModel_1.getInventoryMovementSummary)(filters),
            (0, analyticsModel_1.getAnalyticsSummary)(previousFilters),
        ]);
        return res.json({
            success: true,
            filters: {
                from: fromDate,
                to: toDate,
            },
            summary: summary.rows[0],
            previous_summary: previousSummary.rows[0],
            previous_filters: {
                from: previousFilters.fromDate,
                to: previousFilters.toDate,
            },
            revenue_trend: revenueTrend.rows,
            invoice_status: invoiceStatus.rows,
            payroll_trend: payrollTrend.rows,
            attendance: attendance.rows[0] ?? {
                present: 0,
                absent: 0,
                leave: 0,
                half_day: 0,
            },
            inventory_movements: inventoryMovements.rows[0] ?? {
                stock_in: 0,
                stock_out: 0,
                total_movements: 0,
            },
        });
    }
    catch (error) {
        console.error("Analytics request failed:", error);
        return res.status(500).json({
            success: false,
            message: "Analytics request failed.",
        });
    }
};
exports.getAnalytics = getAnalytics;
